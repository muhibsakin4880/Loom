import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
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
  formatDropAccessPreviewTag,
  formatDropAccessSelectorLabel,
} from '../../utils/dropAccess';
import { COLORS, FONTS } from '../../theme/tokens';
import { DropAccessSheet } from '../common/DropAccessSheet';
import { GlassSurface } from '../common/GlassSurface';
import { UnifiedDropComposer } from '../drop/UnifiedDropComposer';
import {
  ChevronRightIcon,
  CloseIcon,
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
  insets: EdgeInsets;
  onClose: () => void;
  onJoinExistingCta: (channel: CtaChannel) => void;
  onLaunchLoom: (newChannel: CtaChannel) => void;
}

export const CreateLoomModal: React.FC<CreateLoomModalProps> = ({
  visible,
  user,
  existingChannels,
  initialTitle,
  insets,
  onClose,
  onJoinExistingCta,
  onLaunchLoom,
}) => {
  const { height } = useWindowDimensions();

  const [wizardStep, setWizardStep] = useState<1 | 2>(1);
  const [titleInput, setTitleInput] = useState('');
  const [instructionInput, setInstructionInput] = useState('');
  const [selectedCategory, setSelectedCategory] =
    useState<CtaCategory>('Lifestyle');
  const [dropAccess, setDropAccess] = useState<DropAccessMode>('everyone');
  const [allowedDroppers, setAllowedDroppers] = useState<string[]>([]);
  const [isAccessSheetOpen, setIsAccessSheetOpen] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [isTitleFocused, setIsTitleFocused] = useState(false);
  const [isInstructionFocused, setIsInstructionFocused] = useState(false);

  const [isLaunching, setIsLaunching] = useState(false);
  const [sessionCounter, setSessionCounter] = useState(0);

  const titleInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const launchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const modalTranslateY = useSharedValue(height);
  const modalOpacity = useSharedValue(0);
  const heightSV = useSharedValue(height);

  useEffect(() => {
    heightSV.value = height;
    if (!visible) {
      modalTranslateY.value = height;
    }
  }, [height, heightSV, modalTranslateY, visible]);

  // Reset wizard cleanly when opened freshly (pre-filling initialTitle if launched from empty search)
  useEffect(() => {
    if (visible) {
      setSessionCounter((c) => c + 1);
      setWizardStep(1);
      setTitleInput(initialTitle ? initialTitle.trim().toUpperCase().slice(0, 36) : '');
      setInstructionInput('');
      setSelectedCategory('Lifestyle');
      setDropAccess('everyone');
      setAllowedDroppers([]);
      setIsAccessSheetOpen(false);
      setShowDiscardConfirm(false);
      setIsLaunching(false);

      modalOpacity.value = withTiming(1, { duration: 190 });
      modalTranslateY.value = withSpring(0, {
        damping: 24,
        stiffness: 260,
        mass: 0.84,
        overshootClamping: true,
      });
    } else {
      modalOpacity.value = withTiming(0, { duration: 160 });
      modalTranslateY.value = heightSV.value;
    }
  }, [heightSV, initialTitle, modalOpacity, modalTranslateY, visible]);

  useEffect(() => {
    return () => {
      if (launchTimerRef.current) clearTimeout(launchTimerRef.current);
    };
  }, []);

  const hasDraftContent =
    titleInput.trim().length > 0 ||
    instructionInput.trim().length > 0 ||
    dropAccess !== 'everyone';

  const requestCloseStep1 = () => {
    if (isLaunching) return;
    if (hasDraftContent) {
      Keyboard.dismiss();
      setShowDiscardConfirm(true);
    } else {
      onClose();
    }
  };

  useEffect(() => {
    if (!visible || wizardStep !== 1) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (isLaunching) return true;
      if (isAccessSheetOpen) return false;
      if (showDiscardConfirm) {
        setShowDiscardConfirm(false);
        return true;
      }
      requestCloseStep1();
      return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAccessSheetOpen, isLaunching, showDiscardConfirm, visible, wizardStep, hasDraftContent]);

  const modalAnimStyle = useAnimatedStyle(() => ({
    opacity: modalOpacity.value,
    transform: [{ translateY: modalTranslateY.value }],
  }));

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

  if (!visible || !user) return null;

  const normalizedTitle = titleInput.trim().toUpperCase();
  const heroPreviewLabel = normalizedTitle || 'YOUR CTA TITLE';
  const isStep1Valid =
    normalizedTitle.length >= 4 &&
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
    if (isLaunching) return;
    triggerMediumHaptic();
    setIsLaunching(true);

    const newChannelId = `cta-custom-${Date.now()}`;
    const trimmedInstruction = instructionInput.trim();
    const minFreshRank = existingChannels.reduce(
      (min, ch) => Math.min(min, ch.freshRank),
      1,
    );

    const newChannel: CtaChannel = {
      id: newChannelId,
      title: normalizedTitle,
      instruction: trimmedInstruction.length > 0 ? trimmedInstruction : undefined,
      category: selectedCategory,
      architectHandle: user.handle,
      dropAccess,
      allowedDroppers: dropAccess === 'selected' ? allowedDroppers : [],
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
      : dropAccess === 'followers'
        ? UsersIcon
        : LockIcon;

  const topChromeHeight = Math.max(insets.top, 10) + 54;

  return (
    <Animated.View style={[styles.modalRoot, modalAnimStyle]}>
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
            onClose={requestCloseStep1}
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
          <Pressable
            onPress={() => {
              if (isLaunching) return;
              triggerLightHaptic();
              requestCloseStep1();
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
                  onClose();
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
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  modalRoot: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.obsidian,
    zIndex: 92,
  },
  headerChrome: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    zIndex: 40,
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
