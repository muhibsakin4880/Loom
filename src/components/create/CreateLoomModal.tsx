import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { EdgeInsets } from 'react-native-safe-area-context';
import {
  CtaCategory,
  CtaChannel,
  DropAccessMode,
  DropItem,
  LoomUser,
} from '../../types/loom';
import {
  ACTION_STARTER_CHIPS,
  CTA_CATEGORIES,
  findSimilarLiveCtas,
} from '../../utils/ctaMatcher';
import {
  generateUniqueLoomId,
  isEightDigitNumericId,
} from '../../utils/loomId';
import {
  formatDropAccessPreviewTag,
  formatDropAccessSelectorLabel,
} from '../../utils/dropAccess';
import { COLORS, FONTS } from '../../theme/tokens';
import { DropAccessSheet } from '../common/DropAccessSheet';
import { GlassSurface } from '../common/GlassSurface';
import { LoomIdPill } from '../common/LoomIdPill';
import { SmoothTransitionOverlay } from '../common/SmoothTransitionOverlay';
import { UnifiedDropComposer } from '../drop/UnifiedDropComposer';
import {
  ChevronRightIcon,
  CloseIcon,
  FlashIcon,
  GlobeIcon,
  LockIcon,
  SparkIcon,
  UsersIcon,
} from '../icons/LoomIcons';
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics';

interface CreateLoomModalProps {
  visible: boolean;
  user: LoomUser | null;
  existingChannels: CtaChannel[];
  initialTitle?: string;
  defaultDropAccess?: DropAccessMode;
  followedCreators?: string[];
  insets: EdgeInsets;
  onClose: () => void;
  onJoinExistingCta: (channel: CtaChannel) => void;
  onLaunchLoom: (newChannel: CtaChannel) => void;
}

/** `0` = Always Open (evergreen); otherwise the Flash window length in hours. */
type LoomWindowHours = 0 | 2 | 6 | 24;
const DEFAULT_LOOM_WINDOW: LoomWindowHours = 0;
const LOOM_WINDOW_OPTIONS: ReadonlyArray<{
  hours: LoomWindowHours;
  label: string;
}> = [
  { hours: 0, label: 'Always Open' },
  { hours: 2, label: 'Flash · 2h' },
  { hours: 6, label: 'Flash · 6h' },
  { hours: 24, label: 'Flash · 24h' },
];

type DropLimitChoice = 'unlimited' | '10' | '25' | '50' | '100' | 'custom';
const DEFAULT_DROP_LIMIT: DropLimitChoice = 'unlimited';
const DROP_LIMIT_MIN = 2;
const DROP_LIMIT_MAX = 500;
const DROP_LIMIT_OPTIONS: ReadonlyArray<{
  value: DropLimitChoice;
  label: string;
}> = [
  { value: 'unlimited', label: 'Unlimited' },
  { value: '10', label: '10' },
  { value: '25', label: '25' },
  { value: '50', label: '50' },
  { value: '100', label: '100' },
  { value: 'custom', label: 'Custom' },
];

export const CreateLoomModal: React.FC<CreateLoomModalProps> = React.memo(({
  visible,
  user: propUser,
  existingChannels,
  initialTitle,
  defaultDropAccess = 'everyone',
  followedCreators = [],
  insets,
  onClose,
  onJoinExistingCta,
  onLaunchLoom,
}) => {
  const [wizardStep, setWizardStep] = useState<1 | 2>(1);
  const [titleInput, setTitleInput] = useState('');
  const [instructionInput, setInstructionInput] = useState('');
  const [selectedCategory, setSelectedCategory] =
    useState<CtaCategory>('Lifestyle');
  const [dropAccess, setDropAccess] = useState<DropAccessMode>(defaultDropAccess);
  const [selectedWindow, setSelectedWindow] = useState<LoomWindowHours>(
    DEFAULT_LOOM_WINDOW,
  );
  const [selectedDropLimit, setSelectedDropLimit] = useState<DropLimitChoice>(
    DEFAULT_DROP_LIMIT,
  );
  const [customDropLimit, setCustomDropLimit] = useState('');
  const [allowedDroppers, setAllowedDroppers] = useState<string[]>([]);
  const [isAccessSheetOpen, setIsAccessSheetOpen] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [isTitleFocused, setIsTitleFocused] = useState(false);
  const [isInstructionFocused, setIsInstructionFocused] = useState(false);

  const [isLaunching, setIsLaunching] = useState(false);
  const [sessionCounter, setSessionCounter] = useState(0);
  const [draftNumericId, setDraftNumericId] = useState('');

  const titleInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const launchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const existingChannelsRef = useRef(existingChannels);
  existingChannelsRef.current = existingChannels;
  const wasOpenRef = useRef(false);
  const cachedUserRef = useRef<LoomUser | null>(null);
  if (propUser) cachedUserRef.current = propUser;
  const user = propUser ?? cachedUserRef.current;

  const isModalOpen = visible && propUser !== null;

  // Generate draft LID once per modal open and lock through step navigation until closed/published
  useEffect(() => {
    if (isModalOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      setSessionCounter((c) => c + 1);
      setDraftNumericId(generateUniqueLoomId(existingChannelsRef.current));
      setWizardStep(1);
      setTitleInput(initialTitle ? initialTitle.trim().toUpperCase().slice(0, 36) : '');
      setInstructionInput('');
      setSelectedCategory('Lifestyle');
      setDropAccess(defaultDropAccess);
      setSelectedWindow(DEFAULT_LOOM_WINDOW);
      setSelectedDropLimit(DEFAULT_DROP_LIMIT);
      setCustomDropLimit('');
      setAllowedDroppers([]);
      setIsAccessSheetOpen(false);
      setShowDiscardConfirm(false);
      setIsLaunching(false);
    } else if (!isModalOpen) {
      wasOpenRef.current = false;
    }
  }, [defaultDropAccess, initialTitle, isModalOpen]);

  useEffect(() => {
    return () => {
      if (launchTimerRef.current) clearTimeout(launchTimerRef.current);
    };
  }, []);

  const hasDraftContent =
    titleInput.trim().length > 0 ||
    instructionInput.trim().length > 0 ||
    dropAccess !== defaultDropAccess;

  const handleBackIntercept = useCallback(() => {
    if (isLaunching) return true;
    if (showDiscardConfirm) {
      setShowDiscardConfirm(false);
      return true;
    }
    if (hasDraftContent) {
      Keyboard.dismiss();
      setShowDiscardConfirm(true);
      return true;
    }
    return false;
  }, [hasDraftContent, isLaunching, showDiscardConfirm]);

  const similarCtas = useMemo(
    () =>
      findSimilarLiveCtas(
        titleInput,
        existingChannels,
        2,
        user?.handle ?? null,
      ),
    [existingChannels, titleInput, user?.handle],
  );

  const normalizedTitle = titleInput.trim().toUpperCase();
  const heroPreviewLabel = normalizedTitle || 'YOUR CTA TITLE';

  // Drop Cap resolution — Custom input strips every non-digit on both web/native.
  const resolvedDropLimit = useMemo((): number | null => {
    if (selectedDropLimit === 'unlimited') return null;
    if (selectedDropLimit === 'custom') {
      const digits = customDropLimit.replace(/[^0-9]/g, '');
      if (digits.length === 0) return null;
      const parsed = Number.parseInt(digits, 10);
      return Number.isFinite(parsed) ? parsed : null;
    }
    return Number(selectedDropLimit);
  }, [selectedDropLimit, customDropLimit]);
  const isCustomLimitInvalid =
    selectedDropLimit === 'custom' &&
    (resolvedDropLimit === null ||
      resolvedDropLimit < DROP_LIMIT_MIN ||
      resolvedDropLimit > DROP_LIMIT_MAX);

  const limitSummary = useMemo(() => {
    if (selectedWindow === 0 && resolvedDropLimit == null) return null;
    if (selectedWindow === 0) {
      return `Closes after ${resolvedDropLimit} drops`;
    }
    if (resolvedDropLimit == null) return `Closes in ${selectedWindow}h`;
    return `Closes in ${selectedWindow}h or at ${resolvedDropLimit} drops — whichever comes first`;
  }, [selectedWindow, resolvedDropLimit]);

  const isStep1Valid =
    normalizedTitle.length >= 4 &&
    !isCustomLimitInvalid &&
    (dropAccess !== 'selected' || allowedDroppers.length >= 1);

  const handleStarterChipPress = (fillText: string) => {
    triggerLightHaptic();
    setTitleInput(fillText);
    setTimeout(() => {
      titleInputRef.current?.focus();
    }, 30);
  };

  const handleJoinExisting = (channel: CtaChannel) => {
    triggerLightHaptic();
    Keyboard.dismiss();
    onJoinExistingCta(channel);
  };

  const handleGoToStep2 = () => {
    if (!isStep1Valid) return;
    triggerLightHaptic();
    Keyboard.dismiss();
    setWizardStep(2);
  };

  const handleLaunchLoom = (seedDrop: DropItem) => {
    if (isLaunching || !user) return;
    triggerMediumHaptic();
    setIsLaunching(true);

    const newChannelId = `cta-custom-${Date.now()}`;
    const trimmedInstruction = instructionInput.trim();
    const minFreshRank = existingChannels.reduce(
      (min, ch) => Math.min(min, ch.freshRank),
      1,
    );

    const latestChannels = existingChannelsRef.current;
    const usedIds = new Set(latestChannels.map((ch) => ch.numericId));
    const committedNumericId =
      draftNumericId &&
      isEightDigitNumericId(draftNumericId) &&
      !usedIds.has(draftNumericId)
        ? draftNumericId
        : generateUniqueLoomId(latestChannels);

    const newChannel: CtaChannel = {
      id: newChannelId,
      numericId: committedNumericId,
      title: normalizedTitle,
      instruction: trimmedInstruction.length > 0 ? trimmedInstruction : undefined,
      category: selectedCategory,
      architectHandle: user.handle,
      isFlash: selectedWindow !== 0,
      expiresAt:
        selectedWindow === 0
          ? null
          : Date.now() + selectedWindow * 60 * 60 * 1000,
      pulseStatus: 'hot',
      lastContributionAt: Date.now(),
      // Seed Drop counts as 1/maxDrops — maxDrops - 1 spots remain open at launch.
      maxDrops: isCustomLimitInvalid ? null : resolvedDropLimit,
      dropAccess,
      allowedDroppers:
        dropAccess === 'selected'
          ? allowedDroppers
          : dropAccess === 'following'
            ? [...followedCreators]
            : [],
      formatRule: 'Mixed',
      baseDropsCount: 1,
      tunedInCount: 1,
      totalDropsLabel: '1 drop',
      heroActionLabel: heroPreviewLabel,
      baseMomentumCount: 1,
      momentumText: `🔥 Just launched by ${user.handle}`,
      trendingRank: existingChannels.length + 1,
      freshRank: minFreshRank - 1,
      drops: [seedDrop],
    };

    launchTimerRef.current = setTimeout(() => {
      setIsLaunching(false);
      onLaunchLoom(newChannel);
    }, 300);
  };

  const accessPreviewTag = formatDropAccessPreviewTag(dropAccess);
  const AccessRowIcon =
    dropAccess === 'everyone'
      ? GlobeIcon
      : dropAccess === 'followers' || dropAccess === 'following'
        ? UsersIcon
        : LockIcon;

  const topChromeHeight = Math.max(insets.top, 10) + 88;

  return (
    <SmoothTransitionOverlay
      visible={visible && propUser !== null}
      variant="sheet"
      alignContent="stretch"
      zIndex={92}
      dismissOnBackdropPress={false}
      isHigherModalOpen={isAccessSheetOpen || wizardStep === 2}
      onBackIntercept={handleBackIntercept}
      onClose={onClose}
    >
      {({ requestClose }) => {
        if (!user) return null;

        const handleAttemptClose = () => {
          if (isLaunching) return;
          if (hasDraftContent) {
            Keyboard.dismiss();
            setShowDiscardConfirm(true);
          } else {
            requestClose();
          }
        };

        return (
          <View style={styles.modalRoot}>
            {/* Step 2 of 2: Mandatory First Seed Drop via UnifiedDropComposer */}
            {wizardStep === 2 ? (
              <View style={styles.step2Container}>
                <UnifiedDropComposer
                  mode="seed"
                  stepBadge="Step 2 of 2 · Seed Drop"
                  ctaTitle={normalizedTitle || 'YOUR CTA TITLE'}
                  user={user}
                  insets={insets}
                  submitLabel="Launch Loom"
                  isSubmitting={isLaunching}
                  resetKey={`create-seed-${sessionCounter}`}
                  onBack={() => setWizardStep(1)}
                  onPublish={handleLaunchLoom}
                  onClose={handleAttemptClose}
                />
              </View>
            ) : (
        /* Step 1 of 2: Design the CTA Prompt */
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.step1Root}
        >
          <ScrollView
            style={styles.scrollArea}
            contentContainerStyle={[
              styles.scrollContent,
              { paddingTop: topChromeHeight + 12 },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* A. Live Hero CTA Button Preview Card */}
            <GlassSurface borderRadius={20} style={styles.previewCard}>
              <View style={styles.previewHeaderRow}>
                <Text style={styles.previewKicker}>LIVE FEED PREVIEW</Text>
                <View style={styles.previewCategoryChip}>
                  <Text style={styles.previewCategoryText}>
                    {selectedCategory}
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.previewHeroPill,
                  normalizedTitle.length === 0 && styles.previewHeroPillEmpty,
                ]}
              >
                <Text
                  style={styles.previewHeroLabel}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                >
                  {heroPreviewLabel}
                </Text>
              </View>

              <Text style={styles.previewMetaLine} numberOfLines={1}>
                by <Text style={styles.previewMetaStrong}>{user.handle}</Text>
                {accessPreviewTag ? ` · ${accessPreviewTag}` : ''}
                {instructionInput.trim().length > 0
                  ? ` · ${instructionInput.trim()}`
                  : ''}
              </Text>
            </GlassSurface>

            {/* B2. Window selector — Always Open vs. hard Flash countdown */}
            <View style={styles.sectionBlock}>
              <View style={styles.sectionLabelRow}>
                <Text style={styles.sectionLabel}>Window</Text>
                <Text style={styles.counterText}>
                  {selectedWindow === 0 ? 'Evergreen' : `${selectedWindow}h window`}
                </Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.windowChipsRow}
              >
                {LOOM_WINDOW_OPTIONS.map((option) => {
                  const active = selectedWindow === option.hours;
                  return (
                    <Pressable
                      key={option.hours}
                      onPress={() => {
                        triggerLightHaptic();
                        setSelectedWindow(option.hours);
                      }}
                      style={({ pressed }) => [
                        styles.windowChip,
                        active && styles.windowChipActive,
                        pressed && styles.pressedSoft,
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={`Window: ${option.label}`}
                    >
                      {option.hours !== 0 && (
                        <FlashIcon
                          size={12}
                          color={active ? COLORS.white : COLORS.coralGlow}
                        />
                      )}
                      <Text
                        style={[
                          styles.windowChipText,
                          active && styles.windowChipTextActive,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {/* B3. Drop Limit selector — limited slots alongside the Window */}
            <View style={styles.sectionBlock}>
              <View style={styles.sectionLabelRow}>
                <Text style={styles.sectionLabel}>Drop Limit</Text>
                <Text style={styles.counterText}>
                  {selectedDropLimit === 'unlimited'
                    ? 'Unlimited'
                    : resolvedDropLimit != null
                      ? `${resolvedDropLimit} drops`
                      : 'Custom'}
                </Text>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.windowChipsRow}
              >
                {DROP_LIMIT_OPTIONS.map((option) => {
                  const active = selectedDropLimit === option.value;
                  return (
                    <Pressable
                      key={option.value}
                      onPress={() => {
                        triggerLightHaptic();
                        setSelectedDropLimit(option.value);
                      }}
                      style={({ pressed }) => [
                        styles.windowChip,
                        active && styles.windowChipActive,
                        pressed && styles.pressedSoft,
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={`Drop limit: ${option.label}`}
                    >
                      <Text
                        style={[
                          styles.windowChipText,
                          active && styles.windowChipTextActive,
                        ]}
                      >
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {selectedDropLimit === 'custom' && (
                <View style={styles.customLimitWrap}>
                  <View
                    style={[
                      styles.customLimitShell,
                      isCustomLimitInvalid && styles.customLimitShellError,
                    ]}
                  >
                    <TextInput
                      value={customDropLimit}
                      onChangeText={(txt) =>
                        setCustomDropLimit(txt.replace(/[^0-9]/g, ''))
                      }
                      keyboardType="number-pad"
                      placeholder="Enter max drops (2–500)"
                      placeholderTextColor={COLORS.zincDim}
                      style={[
                        styles.customLimitInput,
                        Platform.OS === 'web' &&
                          ({ outlineStyle: 'none' } as unknown as object),
                      ]}
                      returnKeyType="done"
                    />
                  </View>
                  <Text style={styles.customLimitHelper}>
                    Includes your Seed Drop · Closes automatically when reached.
                  </Text>
                  {isCustomLimitInvalid && (
                    <Text style={styles.customLimitError}>
                      Enter a number between 2 and 500
                    </Text>
                  )}
                </View>
              )}
            </View>

            {/* B. Action Title Input & Quick-Starter Verb Chips */}
            <View style={styles.sectionBlock}>
              <View style={styles.sectionLabelRow}>
                <Text style={styles.sectionLabel}>CTA Action Title</Text>
                <Text
                  style={[
                    styles.counterText,
                    titleInput.length >= 32 && styles.counterWarn,
                  ]}
                >
                  {titleInput.length} / 36
                </Text>
              </View>

              <View
                style={[
                  styles.titleInputShell,
                  isTitleFocused && styles.inputShellFocused,
                ]}
              >
                <TextInput
                  ref={titleInputRef}
                  value={titleInput}
                  onChangeText={(txt) => setTitleInput(txt.toUpperCase())}
                  onFocus={() => setIsTitleFocused(true)}
                  onBlur={() => setIsTitleFocused(false)}
                  placeholder="SHOW YOUR WORKSPACE"
                  placeholderTextColor={COLORS.zincDim}
                  maxLength={36}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  style={[
                    styles.titleInput,
                    Platform.OS === 'web' &&
                      ({ outlineStyle: 'none' } as unknown as object),
                  ]}
                  returnKeyType="done"
                />
              </View>

              {titleInput.length === 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.starterChipsRow}
                >
                  {ACTION_STARTER_CHIPS.map((chip) => (
                    <Pressable
                      key={chip.label}
                      onPress={() => handleStarterChipPress(chip.fill)}
                      style={({ pressed }) => [
                        styles.starterChip,
                        pressed && styles.pressedSoft,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`Start CTA with ${chip.label}`}
                    >
                      <Text style={styles.starterChipText}>{chip.label}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              )}

              {/* C. Live Keyword Duplicate Detector */}
              {similarCtas.length > 0 && (
                <View style={styles.duplicateCard}>
                  <View style={styles.duplicateHeaderRow}>
                    <SparkIcon size={14} color="#FBBF24" filled />
                    <Text style={styles.duplicateHeaderText}>
                      Similar live Looms already buzzing
                    </Text>
                  </View>

                  <View style={styles.duplicateList}>
                    {similarCtas.map((match) => (
                      <View key={match.id} style={styles.duplicateRow}>
                        <View style={styles.duplicateMetaCol}>
                          <Text style={styles.duplicateTitle} numberOfLines={1}>
                            {match.title}
                          </Text>
                          <Text style={styles.duplicateSub} numberOfLines={1}>
                            {match.category ?? 'Live'} · {match.totalDropsLabel}
                          </Text>
                        </View>

                        <Pressable
                          onPress={() => handleJoinExisting(match)}
                          style={({ pressed }) => [
                            styles.joinLiveBtn,
                            pressed && styles.pressedSoft,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`Join live ${match.title}`}
                        >
                          <Text style={styles.joinLiveText}>Join Live →</Text>
                        </Pressable>
                      </View>
                    ))}
                  </View>

                  <Text style={styles.duplicateFooterHint}>
                    Or keep going to launch your own unique twist.
                  </Text>
                </View>
              )}
            </View>

            {/* D. Optional 1-Line Prompt Instruction */}
            <View style={styles.sectionBlock}>
              <View style={styles.sectionLabelRow}>
                <Text style={styles.sectionLabel}>
                  Prompt Instruction{' '}
                  <Text style={styles.optionalTag}>(optional)</Text>
                </Text>
                <Text style={styles.counterText}>
                  {instructionInput.length} / 70
                </Text>
              </View>

              <View
                style={[
                  styles.instructionShell,
                  isInstructionFocused && styles.inputShellFocused,
                ]}
              >
                <TextInput
                  value={instructionInput}
                  onChangeText={setInstructionInput}
                  onFocus={() => setIsInstructionFocused(true)}
                  onBlur={() => setIsInstructionFocused(false)}
                  placeholder="Keep it real — no cleaning up first!"
                  placeholderTextColor={COLORS.zincDim}
                  maxLength={70}
                  style={[
                    styles.instructionInput,
                    Platform.OS === 'web' &&
                      ({ outlineStyle: 'none' } as unknown as object),
                  ]}
                  returnKeyType="done"
                />
              </View>
            </View>

            {/* E. Category Selector */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>Category</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.categoryRow}
              >
                {CTA_CATEGORIES.map((cat) => {
                  const isSelected = selectedCategory === cat;
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => {
                        triggerLightHaptic();
                        setSelectedCategory(cat);
                      }}
                      style={({ pressed }) => [
                        styles.categoryPill,
                        isSelected && styles.categoryPillSelected,
                        pressed && styles.pressedSoft,
                      ]}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: isSelected }}
                    >
                      <Text
                        style={[
                          styles.categoryLabel,
                          isSelected && styles.categoryLabelSelected,
                        ]}
                      >
                        {cat}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {/* G. Single-Line "Who can drop" Selector Row */}
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                Keyboard.dismiss();
                setIsAccessSheetOpen(true);
              }}
              style={({ pressed }) => [
                styles.accessSelectorRow,
                pressed && styles.pressedSoft,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Who can drop, ${formatDropAccessSelectorLabel(dropAccess, allowedDroppers.length)}`}
            >
              <View style={styles.accessLeftRow}>
                <View
                  style={[
                    styles.accessIconWrap,
                    dropAccess !== 'everyone' && styles.accessIconWrapActive,
                  ]}
                >
                  <AccessRowIcon
                    size={15.5}
                    color={
                      dropAccess !== 'everyone'
                        ? COLORS.coralGlow
                        : COLORS.zincLight
                    }
                  />
                </View>
                <Text style={styles.accessRowTitle}>Who can drop</Text>
              </View>

              <View style={styles.accessRightRow}>
                <Text style={styles.accessValueText}>
                  {formatDropAccessSelectorLabel(
                    dropAccess,
                    allowedDroppers.length,
                  )}
                </Text>
                <ChevronRightIcon size={15} color={COLORS.zincMuted} />
              </View>
            </Pressable>
          </ScrollView>

          {/* G. Keyboard-Pinned Primary Action Bar */}
          <View
            style={[
              styles.pinnedFooter,
              { paddingBottom: Math.max(insets.bottom, 12) + 4 },
            ]}
          >
            {limitSummary && (
              <Text style={styles.limitSummary} numberOfLines={1}>
                {limitSummary}
              </Text>
            )}
            <Pressable
              onPress={handleGoToStep2}
              disabled={!isStep1Valid}
              style={({ pressed }) => [
                styles.nextStepBtn,
                !isStep1Valid && styles.nextStepBtnDisabled,
                pressed && isStep1Valid && styles.pressedSoft,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Next: Add First Drop"
            >
              <Text style={styles.nextStepLabel}>Next: Add First Drop</Text>
              <ChevronRightIcon size={17} color={COLORS.white} />
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      )}

      {/* Step 1 Header Chrome (Step 2 uses UnifiedDropComposer top bar) */}
      {wizardStep === 1 && (
        <View
          style={[
            styles.headerChrome,
            { paddingTop: Math.max(insets.top, 10) + 6 },
          ]}
          pointerEvents="box-none"
        >
          <View style={styles.headerTopRow} pointerEvents="box-none">
            <Pressable
              onPress={() => {
                if (isLaunching) return;
                triggerLightHaptic();
                handleAttemptClose();
              }}
              style={styles.headerLeftBtn}
              accessibilityRole="button"
              accessibilityLabel="Close Create Loom"
            >
              <GlassSurface borderRadius={22} style={styles.headerCircleGlass}>
                <CloseIcon size={18} color={COLORS.white} />
              </GlassSurface>
            </Pressable>

            <View style={styles.progressCenter} pointerEvents="none">
              <Text style={styles.progressStepText} numberOfLines={1}>
                Step 1 of 2 · Design CTA
              </Text>
              <View style={styles.progressSegments}>
                <View style={[styles.progressSeg, styles.progressSegActive]} />
                <View style={styles.progressSeg} />
              </View>
            </View>

            <GlassSurface borderRadius={999} style={styles.architectBadge}>
              <View style={styles.architectDot} />
              <Text style={styles.architectBadgeText} numberOfLines={1}>
                Architect · {user.handle}
              </Text>
            </GlassSurface>
          </View>

          {draftNumericId ? (
            <View style={styles.headerLidRow} pointerEvents="box-none">
              <LoomIdPill
                numericId={draftNumericId}
                size="sm"
                testID="create-loom-step1-lid-pill"
                valueTestID="create-loom-step1-lid-value"
              />
            </View>
          ) : null}
        </View>
      )}

      {/* Reusable "Who can drop" Selector Bottom Sheet */}
      <DropAccessSheet
        visible={isAccessSheetOpen && wizardStep === 1}
        insets={insets}
        initialAccess={dropAccess}
        initialAllowedDroppers={allowedDroppers}
        zIndex={99}
        onDismiss={() => setIsAccessSheetOpen(false)}
        onConfirm={(nextAccess, nextAllowed) => {
          setDropAccess(nextAccess);
          setAllowedDroppers(nextAllowed);
          setIsAccessSheetOpen(false);
        }}
      />

      {/* Glassmorphic Discard Confirmation Dialog */}
      {showDiscardConfirm && (
        <View style={styles.confirmOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setShowDiscardConfirm(false)}
          />
          <GlassSurface borderRadius={22} style={styles.confirmDialog}>
            <Text style={styles.confirmTitle}>Discard this Loom?</Text>
            <Text style={styles.confirmBody}>
              Your drafted prompt and settings will be cleared if you leave now.
            </Text>
            <View style={styles.confirmActions}>
              <Pressable
                onPress={() => setShowDiscardConfirm(false)}
                style={({ pressed }) => [
                  styles.keepEditingBtn,
                  pressed && styles.pressedSoft,
                ]}
                accessibilityRole="button"
              >
                <Text style={styles.keepEditingText}>Keep Editing</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setShowDiscardConfirm(false);
                  requestClose();
                }}
                style={({ pressed }) => [
                  styles.discardBtn,
                  pressed && styles.pressedSoft,
                ]}
                accessibilityRole="button"
              >
                <Text style={styles.discardText}>Discard</Text>
              </Pressable>
            </View>
          </GlassSurface>
        </View>
      )}
          </View>
        );
      }}
    </SmoothTransitionOverlay>
  );
});

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: COLORS.obsidian,
  },
  headerChrome: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 14,
    paddingBottom: 8,
    backgroundColor: 'rgba(9, 9, 11, 0.94)',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
    gap: 6,
    zIndex: 40,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerLidRow: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerLeftBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCircleGlass: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.glassSurfaceSheet,
  },
  progressCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  progressStepText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.white,
    letterSpacing: 0.2,
  },
  progressSegments: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    width: '100%',
    maxWidth: 132,
  },
  progressSeg: {
    flex: 1,
    height: 3.5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  progressSegActive: {
    backgroundColor: COLORS.coral,
  },
  architectBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: COLORS.glassSurfaceSheet,
    maxWidth: 116,
  },
  architectDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.coral,
  },
  architectBadgeText: {
    fontFamily: FONTS.semiBold,
    fontSize: 10.5,
    color: COLORS.zincLight,
  },
  step1Root: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 20,
  },
  previewCard: {
    padding: 14,
    backgroundColor: COLORS.glassSurfaceSheet,
    borderColor: COLORS.glassBorder,
  },
  previewHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  previewKicker: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    letterSpacing: 0.9,
    color: COLORS.zincMuted,
  },
  previewCategoryChip: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  previewCategoryText: {
    fontFamily: FONTS.semiBold,
    fontSize: 10.5,
    color: COLORS.zincLight,
  },
  previewHeroPill: {
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 122, 89, 0.55)',
    shadowColor: COLORS.coral,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
  },
  previewHeroPillEmpty: {
    opacity: 0.72,
  },
  previewHeroLabel: {
    fontFamily: FONTS.extraBold,
    fontSize: 13.5,
    letterSpacing: 0.6,
    color: COLORS.white,
  },
  previewMetaLine: {
    marginTop: 9,
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    color: COLORS.zincMuted,
    textAlign: 'center',
  },
  previewMetaStrong: {
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  sectionBlock: {
    gap: 8,
  },
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionLabel: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.zincLight,
    letterSpacing: 0.15,
  },
  optionalTag: {
    fontFamily: FONTS.regular,
    color: COLORS.zincMuted,
  },
  counterText: {
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    color: COLORS.zincMuted,
    fontVariant: ['tabular-nums'],
  },
  counterWarn: {
    color: COLORS.coralGlow,
  },
  titleInputShell: {
    minHeight: 54,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  inputShellFocused: {
    borderColor: COLORS.coral,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
  },
  titleInput: {
    fontFamily: FONTS.extraBold,
    fontSize: 17,
    letterSpacing: 0.5,
    color: COLORS.white,
    paddingVertical: 12,
  },
  windowChipsRow: {
    gap: 8,
    paddingTop: 2,
    paddingRight: 4,
  },
  windowChip: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  windowChipActive: {
    backgroundColor: 'rgba(255, 79, 43, 0.14)',
    borderColor: COLORS.coralBorder,
  },
  windowChipText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11.5,
    letterSpacing: 0.2,
    color: COLORS.zincLight,
  },
  windowChipTextActive: {
    color: COLORS.white,
  },
  customLimitWrap: {
    marginTop: 10,
  },
  customLimitShell: {
    minHeight: 42,
    borderRadius: 12,
    paddingHorizontal: 13,
    justifyContent: 'center',
    backgroundColor: COLORS.glassUrgency,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  customLimitShellError: {
    borderColor: COLORS.coralCriticalBorder,
  },
  customLimitInput: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  customLimitHelper: {
    marginTop: 6,
    fontFamily: FONTS.regular,
    fontSize: 10.5,
    lineHeight: 15,
    color: COLORS.zincDim,
  },
  customLimitError: {
    marginTop: 5,
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: COLORS.coral,
  },
  limitSummary: {
    marginBottom: 9,
    textAlign: 'center',
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    color: COLORS.zincMuted,
  },
  starterChipsRow: {
    gap: 8,
    paddingTop: 2,
  },
  starterChip: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starterChipText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    letterSpacing: 0.4,
    color: COLORS.zincLight,
  },
  duplicateCard: {
    marginTop: 4,
    padding: 13,
    borderRadius: 16,
    backgroundColor: 'rgba(245, 158, 11, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.34)',
    gap: 10,
  },
  duplicateHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  duplicateHeaderText: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    color: '#FDE68A',
  },
  duplicateList: {
    gap: 8,
  },
  duplicateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(18, 18, 22, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  duplicateMetaCol: {
    flex: 1,
  },
  duplicateTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 12,
    color: COLORS.white,
    letterSpacing: 0.25,
  },
  duplicateSub: {
    marginTop: 2,
    fontFamily: FONTS.medium,
    fontSize: 11.5,
    color: COLORS.zincMuted,
  },
  joinLiveBtn: {
    minHeight: 44,
    paddingHorizontal: 13,
    borderRadius: 22,
    backgroundColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinLiveText: {
    fontFamily: FONTS.extraBold,
    fontSize: 12,
    color: COLORS.obsidian,
  },
  duplicateFooterHint: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.zincMuted,
  },
  instructionShell: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  instructionInput: {
    fontFamily: FONTS.medium,
    fontSize: 14,
    color: COLORS.white,
    paddingVertical: 10,
  },
  categoryRow: {
    gap: 8,
  },
  categoryPill: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: COLORS.glassSurfaceSheet,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryPillSelected: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.white,
  },
  categoryLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
    color: COLORS.zincLight,
  },
  categoryLabelSelected: {
    fontFamily: FONTS.bold,
    color: COLORS.obsidian,
  },
  accessSelectorRow: {
    minHeight: 54,
    borderRadius: 16,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: 'rgba(18, 18, 22, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  accessLeftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  accessIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  accessIconWrapActive: {
    backgroundColor: 'rgba(255, 79, 43, 0.16)',
  },
  accessRowTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.zincLight,
  },
  accessRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  accessValueText: {
    fontFamily: FONTS.semiBold,
    fontSize: 13.5,
    color: COLORS.white,
  },
  pinnedFooter: {
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: 'rgba(9, 9, 11, 0.92)',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.glassBorder,
  },
  nextStepBtn: {
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.coral,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: COLORS.coral,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
  },
  nextStepBtnDisabled: {
    backgroundColor: 'rgba(255, 79, 43, 0.32)',
    shadowOpacity: 0,
  },
  nextStepLabel: {
    fontFamily: FONTS.extraBold,
    fontSize: 15,
    color: COLORS.white,
    letterSpacing: 0.2,
  },
  step2Container: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
  },
  confirmOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    zIndex: 100,
  },
  confirmDialog: {
    width: '100%',
    maxWidth: 320,
    padding: 20,
    backgroundColor: 'rgba(18, 18, 22, 0.96)',
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  confirmTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 18,
    color: COLORS.white,
  },
  confirmBody: {
    marginTop: 6,
    fontFamily: FONTS.regular,
    fontSize: 13.5,
    lineHeight: 19,
    color: COLORS.zincMuted,
  },
  confirmActions: {
    marginTop: 18,
    flexDirection: 'row',
    gap: 10,
  },
  keepEditingBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keepEditingText: {
    fontFamily: FONTS.semiBold,
    fontSize: 13.5,
    color: COLORS.white,
  },
  discardBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 22,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discardText: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.white,
  },
  pressedSoft: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
});
