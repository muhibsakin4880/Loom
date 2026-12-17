import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ImageLoadEvent,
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
import { useViewportDimensions } from '../../utils/webLayout';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';
import Animated, {
  Easing,
  FadeIn,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as ImagePicker from 'expo-image-picker';
import { EdgeInsets } from 'react-native-safe-area-context';
import {
  DropItem,
  LoomUser,
  MediaPickerKind,
  MockCaptureOption,
  StoryFrame,
} from '../../types/loom';
import {
  LONG_VIDEO_GALLERY_OPTIONS,
  PHOTO_GALLERY_OPTIONS,
  PHOTO_LENS_SCENES,
  RECORDED_GALLERY_VIDEO_SAMPLE,
  VIDEO_GALLERY_CLIPS,
  VIDEO_LENS_SCENES,
} from '../../data/mockCaptureAssets';
import { COLORS, FONTS } from '../../theme/tokens';
import { GlassSurface } from '../common/GlassSurface';
import { useOverlayBackStack } from '../common/SmoothTransitionOverlay';
import {
  ArrowLeftIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpTinyIcon,
  CloseIcon,
  FlipCameraIcon,
  LandscapeVideoIcon,
  PauseIcon,
  PhotoFrameIcon,
  PlayBadgeIcon,
  PlusIcon,
  RetakeIcon,
  StoryFramesIcon,
  TitleTypeIcon,
  VerticalReelIcon,
  VideoIcon,
} from '../icons/LoomIcons';
import { formatDurationMMSS } from '../../utils/format';
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics';
import {
  DEFAULT_PHOTO_FALLBACK_RATIO,
  DEFAULT_VIDEO_FALLBACK_RATIO,
  extractImageLoadAspectRatio,
  getCachedAspectRatio,
  probeImageAspectRatio,
} from '../../utils/mediaAspectRatio';

export interface AttachedComposerMedia {
  type: 'photo' | 'video' | 'reel';
  imageUrl: string;
  durationSec: number;
  aspectRatio: number;
  backdropGradient: readonly [string, string, string];
  label: string;
}

export interface UnifiedDropComposerProps {
  ctaTitle: string;
  user: LoomUser;
  insets: EdgeInsets;
  mode?: 'drop' | 'seed';
  stepBadge?: string;
  submitLabel?: string;
  contextKicker?: string;
  isSubmitting?: boolean;
  initialMediaPicker?: MediaPickerKind | null;
  resetKey?: string;
  onPublish: (draftDrop: DropItem) => void;
  onBack?: () => void;
  onClose: () => void;
}

const MAX_TEXT_CHARS = 2000;
const CHAR_COUNTER_THRESHOLD = 1500;
const MAX_STORY_FRAMES = 6;
const MIN_STORY_FRAMES = 2;

interface DraftStoryFrame {
  id: string;
  kind: 'photo' | 'text';
  mediaUrl?: string;
  text: string;
}

function createInitialStoryFrames(seed = Date.now()): DraftStoryFrame[] {
  return [
    { id: `draft-sf-${seed}-1`, kind: 'photo', text: '' },
    { id: `draft-sf-${seed}-2`, kind: 'text', text: '' },
  ];
}
const MAX_REEL_MS = 10000;
const REC_RING_SIZE = 68;
const REC_RING_STROKE = 4;
const REC_RING_RADIUS = (REC_RING_SIZE - REC_RING_STROKE) / 2;
const REC_RING_CIRC = 2 * Math.PI * REC_RING_RADIUS;

export const UnifiedDropComposer: React.FC<UnifiedDropComposerProps> = ({
  ctaTitle,
  user,
  insets,
  mode = 'drop',
  stepBadge,
  submitLabel = 'Drop',
  contextKicker = 'Dropping into',
  isSubmitting = false,
  initialMediaPicker = null,
  resetKey,
  onPublish,
  onBack,
  onClose,
}) => {
  const { width, height } = useViewportDimensions();

  const [showTitleInput, setShowTitleInput] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [textInput, setTextInput] = useState('');
  const [attachedMedia, setAttachedMedia] =
    useState<AttachedComposerMedia | null>(null);
  const [isInlineMediaPlaying, setIsInlineMediaPlaying] = useState(true);
  const [inlineMediaElapsedMs, setInlineMediaElapsedMs] = useState(0);

  const [isStoryMode, setIsStoryMode] = useState(
    initialMediaPicker === 'story',
  );
  const [storyDraftFrames, setStoryDraftFrames] = useState<DraftStoryFrame[]>(
    () => createInitialStoryFrames(),
  );
  const [activeStoryFrameIdx, setActiveStoryFrameIdx] = useState(0);

  const [showVideoMenu, setShowVideoMenu] = useState(false);
  const [activeDrawer, setActiveDrawer] = useState<
    Exclude<MediaPickerKind, 'story'> | null
  >(
    initialMediaPicker && initialMediaPicker !== 'story'
      ? initialMediaPicker
      : null,
  );
  const [cameraFacing, setCameraFacing] = useState<'rear' | 'front'>('rear');
  const [isRecordingReel, setIsRecordingReel] = useState(false);
  const [recElapsedMs, setRecElapsedMs] = useState(0);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  const titleInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const bodyInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const recordIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const shutterTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recPressStartRef = useRef(0);
  const inlineMediaTickRef = useRef(Date.now());

  const submitScale = useSharedValue(1);
  const shutterFlashOpacity = useSharedValue(0);
  const lensDriftScale = useSharedValue(1.02);
  const inlineReelScale = useSharedValue(1);

  const stopRecordingTimer = useCallback(() => {
    if (recordIntervalRef.current) {
      clearInterval(recordIntervalRef.current);
      recordIntervalRef.current = null;
    }
  }, []);

  // Reset draft cleanly whenever opened fresh
  useEffect(() => {
    stopRecordingTimer();
    if (shutterTimerRef.current) {
      clearTimeout(shutterTimerRef.current);
      shutterTimerRef.current = null;
    }
    setShowTitleInput(false);
    setTitleInput('');
    setTextInput('');
    setAttachedMedia(null);
    setIsInlineMediaPlaying(true);
    setInlineMediaElapsedMs(0);
    setIsStoryMode(initialMediaPicker === 'story');
    setStoryDraftFrames(createInitialStoryFrames());
    setActiveStoryFrameIdx(0);
    setShowVideoMenu(false);
    setActiveDrawer(
      initialMediaPicker && initialMediaPicker !== 'story'
        ? initialMediaPicker
        : null,
    );
    setCameraFacing('rear');
    setIsRecordingReel(false);
    setRecElapsedMs(0);
    setShowDiscardConfirm(false);
  }, [initialMediaPicker, resetKey, stopRecordingTimer]);

  useEffect(() => {
    return () => {
      stopRecordingTimer();
      if (shutterTimerRef.current) clearTimeout(shutterTimerRef.current);
    };
  }, [stopRecordingTimer]);

  // Ambient live drift inside open camera/reel drawer
  useEffect(() => {
    if (!activeDrawer) {
      cancelAnimation(lensDriftScale);
      lensDriftScale.value = 1.02;
      return;
    }
    lensDriftScale.value = withRepeat(
      withSequence(
        withTiming(1.07, { duration: 3800, easing: Easing.inOut(Easing.quad) }),
        withTiming(1.01, { duration: 3800, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      true,
    );
    return () => cancelAnimation(lensDriftScale);
  }, [activeDrawer, lensDriftScale]);

  // Inline attached Reel / Video preview playback loop
  useEffect(() => {
    const isMotionAttached =
      attachedMedia?.type === 'reel' || attachedMedia?.type === 'video';
    if (!isMotionAttached || !isInlineMediaPlaying || activeDrawer) {
      cancelAnimation(inlineReelScale);
      return;
    }
    const durMs = Math.max(1000, attachedMedia.durationSec * 1000);
    inlineMediaTickRef.current = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const delta = now - inlineMediaTickRef.current;
      inlineMediaTickRef.current = now;
      setInlineMediaElapsedMs((prev) => (prev + delta) % durMs);
    }, 200);

    if (attachedMedia.type === 'reel') {
      inlineReelScale.value = withRepeat(
        withSequence(
          withTiming(1.06, { duration: 3600, easing: Easing.inOut(Easing.quad) }),
          withTiming(1, { duration: 3600, easing: Easing.inOut(Easing.quad) }),
        ),
        -1,
        true,
      );
    } else {
      inlineReelScale.value = 1;
    }

    return () => {
      clearInterval(timer);
      cancelAnimation(inlineReelScale);
    };
  }, [activeDrawer, attachedMedia, inlineReelScale, isInlineMediaPlaying]);

  const validStoryFrames = storyDraftFrames.filter((f) =>
    f.kind === 'photo' ? Boolean(f.mediaUrl) : f.text.trim().length > 0,
  );

  const hasStoryDraftContent = storyDraftFrames.some(
    (f) => Boolean(f.mediaUrl) || f.text.trim().length > 0,
  );

  const hasDraftContent =
    textInput.trim().length > 0 ||
    titleInput.trim().length > 0 ||
    attachedMedia !== null ||
    (isStoryMode && hasStoryDraftContent);

  const canSubmit = isStoryMode
    ? validStoryFrames.length >= MIN_STORY_FRAMES && !isSubmitting
    : (textInput.trim().length > 0 || attachedMedia !== null) && !isSubmitting;

  const requestBackOrClose = useCallback(() => {
    if (isSubmitting) return;
    if (showDiscardConfirm) {
      setShowDiscardConfirm(false);
      return;
    }
    if (showVideoMenu) {
      setShowVideoMenu(false);
      return;
    }
    if (activeDrawer) {
      stopRecordingTimer();
      setIsRecordingReel(false);
      setActiveDrawer(null);
      return;
    }
    if (mode === 'seed' && onBack) {
      Keyboard.dismiss();
      onBack();
      return;
    }
    if (hasDraftContent) {
      Keyboard.dismiss();
      setShowDiscardConfirm(true);
      return;
    }
    onClose();
  }, [
    activeDrawer,
    hasDraftContent,
    isSubmitting,
    mode,
    onBack,
    onClose,
    showDiscardConfirm,
    showVideoMenu,
    stopRecordingTimer,
  ]);

  useOverlayBackStack(true, 94, () => {
    requestBackOrClose();
    return true;
  });

  const attachPhotoOption = useCallback((option: MockCaptureOption) => {
    triggerLightHaptic();
    const initialRatio =
      getCachedAspectRatio(option.imageUrl) ??
      option.aspectRatio ??
      DEFAULT_PHOTO_FALLBACK_RATIO;
    setAttachedMedia({
      type: 'photo',
      imageUrl: option.imageUrl,
      durationSec: 0,
      aspectRatio: initialRatio,
      backdropGradient: option.backdropGradient,
      label: option.label,
    });
    probeImageAspectRatio(option.imageUrl, (ratio) => {
      setAttachedMedia((prev) =>
        prev && prev.type === 'photo' && prev.imageUrl === option.imageUrl
          ? { ...prev, aspectRatio: ratio }
          : prev,
      );
    });
    setShowVideoMenu(false);
    setActiveDrawer(null);
  }, []);

  const attachVideoOption = useCallback((option: MockCaptureOption) => {
    triggerLightHaptic();
    const initialRatio =
      getCachedAspectRatio(option.imageUrl) ??
      option.aspectRatio ??
      DEFAULT_VIDEO_FALLBACK_RATIO;
    setAttachedMedia({
      type: 'video',
      imageUrl: option.imageUrl,
      durationSec: option.durationSec ?? 84,
      aspectRatio: initialRatio,
      backdropGradient: option.backdropGradient,
      label: option.label,
    });
    probeImageAspectRatio(option.imageUrl, (ratio) => {
      setAttachedMedia((prev) =>
        prev && prev.type === 'video' && prev.imageUrl === option.imageUrl
          ? { ...prev, aspectRatio: ratio }
          : prev,
      );
    });
    setIsInlineMediaPlaying(true);
    setInlineMediaElapsedMs(0);
    setShowVideoMenu(false);
    setActiveDrawer(null);
  }, []);

  const attachReelOption = useCallback((option: MockCaptureOption) => {
    triggerLightHaptic();
    setAttachedMedia({
      type: 'reel',
      imageUrl: option.imageUrl,
      durationSec: option.durationSec ?? 10,
      aspectRatio: option.aspectRatio ?? 9 / 16,
      backdropGradient: option.backdropGradient,
      label: option.label,
    });
    setIsInlineMediaPlaying(true);
    setInlineMediaElapsedMs(0);
    setShowVideoMenu(false);
    setActiveDrawer(null);
  }, []);

  const handlePhotoShutter = () => {
    if (shutterTimerRef.current) return;
    triggerMediumHaptic();
    shutterFlashOpacity.value = withSequence(
      withTiming(0.85, { duration: 70 }),
      withTiming(0, { duration: 160 }),
    );
    const lens = PHOTO_LENS_SCENES[cameraFacing];
    shutterTimerRef.current = setTimeout(() => {
      shutterTimerRef.current = null;
      attachPhotoOption(lens);
    }, 180);
  };

  const finishReelCapture = useCallback(
    (finalMs: number) => {
      stopRecordingTimer();
      setIsRecordingReel(false);
      triggerMediumHaptic();
      const lens = VIDEO_LENS_SCENES[cameraFacing];
      const durationSec = Math.max(
        1,
        Math.min(10, Math.round(finalMs / 1000) || 10),
      );
      attachReelOption({
        ...lens,
        durationSec,
      });
    },
    [attachReelOption, cameraFacing, stopRecordingTimer],
  );

  const startReelRecording = useCallback(() => {
    if (isRecordingReel) return;
    triggerMediumHaptic();
    setIsRecordingReel(true);
    setRecElapsedMs(0);

    const startedAt = Date.now();
    stopRecordingTimer();
    recordIntervalRef.current = setInterval(() => {
      const nextMs = Date.now() - startedAt;
      if (nextMs >= MAX_REEL_MS) {
        setRecElapsedMs(MAX_REEL_MS);
        finishReelCapture(MAX_REEL_MS);
      } else {
        setRecElapsedMs(nextMs);
      }
    }, 50);
  }, [finishReelCapture, isRecordingReel, stopRecordingTimer]);

  const handleReelPressIn = () => {
    recPressStartRef.current = Date.now();
    if (!isRecordingReel) {
      startReelRecording();
    }
  };

  const handleReelPressOut = () => {
    if (!isRecordingReel) return;
    const heldMs = Date.now() - recPressStartRef.current;
    if (heldMs > 320) {
      finishReelCapture(Math.max(recElapsedMs, heldMs));
    }
  };

  const handleReelTap = () => {
    const heldMs = Date.now() - recPressStartRef.current;
    if (isRecordingReel && heldMs < 320 && recElapsedMs > 250) {
      finishReelCapture(recElapsedMs);
    }
  };

  const handleToggleTitle = () => {
    triggerLightHaptic();
    if (isStoryMode) {
      setIsStoryMode(false);
    }
    if (showTitleInput) {
      setShowTitleInput(false);
      setTitleInput('');
      return;
    }
    setShowTitleInput(true);
    setTimeout(() => {
      titleInputRef.current?.focus();
    }, 50);
  };

  const handleToggleStoryMode = () => {
    triggerLightHaptic();
    Keyboard.dismiss();
    setShowVideoMenu(false);
    setActiveDrawer(null);
    setIsStoryMode((curr) => !curr);
  };

  const updateActiveStoryFrame = useCallback(
    (patch: Partial<DraftStoryFrame>) => {
      setStoryDraftFrames((prev) =>
        prev.map((frame, idx) =>
          idx === activeStoryFrameIdx ? { ...frame, ...patch } : frame,
        ),
      );
    },
    [activeStoryFrameIdx],
  );

  const handlePickStoryPhoto = useCallback(async () => {
    triggerLightHaptic();
    // Web has no native image library — the inline quick-pick gallery is the
    // fallback. Native picker behavior is left completely unchanged.
    if (Platform.OS === 'web') return;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.85,
      });
      if (!result.canceled && result.assets?.[0]?.uri) {
        updateActiveStoryFrame({
          kind: 'photo',
          mediaUrl: result.assets[0].uri,
        });
      }
    } catch {
      // Fallback quick-pick gallery remains visible inline
    }
  }, [updateActiveStoryFrame]);

  const handleAddStoryFrame = useCallback(() => {
    if (storyDraftFrames.length >= MAX_STORY_FRAMES) return;
    triggerLightHaptic();
    const nextIdx = storyDraftFrames.length;
    const nextFrame: DraftStoryFrame = {
      id: `draft-sf-${Date.now()}-${nextIdx}`,
      kind: nextIdx % 2 === 0 ? 'photo' : 'text',
      text: '',
    };
    setStoryDraftFrames((prev) => [...prev, nextFrame]);
    setActiveStoryFrameIdx(nextIdx);
  }, [storyDraftFrames.length]);

  const handleDeleteStoryFrame = useCallback(
    (idx: number) => {
      if (storyDraftFrames.length <= 1) return;
      triggerLightHaptic();
      setStoryDraftFrames((prev) => prev.filter((_, i) => i !== idx));
      setActiveStoryFrameIdx((curr) => {
        if (idx < curr) return Math.max(0, curr - 1);
        if (idx === curr) return Math.max(0, Math.min(curr, storyDraftFrames.length - 2));
        return curr;
      });
    },
    [storyDraftFrames.length],
  );

  const handleMoveActiveStoryFrame = useCallback(
    (delta: -1 | 1) => {
      const targetIdx = activeStoryFrameIdx + delta;
      if (targetIdx < 0 || targetIdx >= storyDraftFrames.length) return;
      triggerLightHaptic();
      setStoryDraftFrames((prev) => {
        const next = [...prev];
        const temp = next[activeStoryFrameIdx];
        next[activeStoryFrameIdx] = next[targetIdx];
        next[targetIdx] = temp;
        return next;
      });
      setActiveStoryFrameIdx(targetIdx);
    },
    [activeStoryFrameIdx, storyDraftFrames.length],
  );

  const buildUnifiedDraftDrop = (): DropItem => {
    const trimmedText = textInput.trim();
    const optionalTitle = showTitleInput ? titleInput.trim() : '';
    const hasTitle = optionalTitle.length > 0;
    const hasText = trimmedText.length > 0;
    const hasMultilineOrBreak = trimmedText.includes('\n');

    const baseAuthor = {
      handle: user.handle,
      initials: user.initials,
      avatarColor: user.avatarColor,
      city: user.city,
    };

    const id = `user-drop-${Date.now()}`;

    // Case 0: Permanent Multi-Frame Story Drop (2–6 frames)
    if (isStoryMode) {
      const builtFrames: StoryFrame[] = validStoryFrames.map((f, idx) => ({
        id: `${id}-f-${idx + 1}`,
        kind: f.kind,
        mediaUrl: f.kind === 'photo' ? f.mediaUrl : undefined,
        text: f.text.trim() || undefined,
        durationMs: 5000,
      }));
      const firstPhoto = builtFrames.find(
        (f) => f.kind === 'photo' && Boolean(f.mediaUrl),
      );
      const coverFrame = builtFrames[0];

      return {
        id,
        kind: 'story',
        mediaType: 'story',
        mediaUrl:
          coverFrame?.kind === 'photo' ? coverFrame.mediaUrl : firstPhoto?.mediaUrl,
        imageUrl:
          coverFrame?.kind === 'photo' ? coverFrame.mediaUrl : firstPhoto?.mediaUrl,
        storyFrames: builtFrames,
        author: baseAuthor,
        timeAgo: 'Just now',
        sparks: 1,
        views: 1,
        backdropGradient: ['#14161E', '#0D0E13', '#09090B'],
      };
    }

    // Case 1, 2, 3: Photo, Video, or 10s Reel is attached
    if (attachedMedia) {
      const hasTimedMedia =
        attachedMedia.type === 'video' || attachedMedia.type === 'reel';
      const dur = hasTimedMedia ? attachedMedia.durationSec : undefined;

      // 1. Media only (no text, no title)
      if (!hasText && !hasTitle) {
        return {
          id,
          kind: attachedMedia.type,
          mediaType: attachedMedia.type,
          mediaUrl: attachedMedia.imageUrl,
          imageUrl: attachedMedia.imageUrl,
          durationSec: dur,
          videoDurationSec: dur,
          aspectRatio: attachedMedia.aspectRatio,
          author: baseAuthor,
          timeAgo: 'Just now',
          sparks: 1,
          views: 1,
          backdropGradient: attachedMedia.backdropGradient,
        };
      }

      // 2. Media + short single-line light caption (<= 140 chars, no title, no line breaks)
      const isLightCaption =
        hasText &&
        trimmedText.length <= 140 &&
        !hasTitle &&
        !hasMultilineOrBreak;

      if (isLightCaption) {
        return {
          id,
          kind: attachedMedia.type,
          mediaType: attachedMedia.type,
          mediaUrl: attachedMedia.imageUrl,
          imageUrl: attachedMedia.imageUrl,
          durationSec: dur,
          videoDurationSec: dur,
          aspectRatio: attachedMedia.aspectRatio,
          caption: trimmedText,
          author: baseAuthor,
          timeAgo: 'Just now',
          sparks: 1,
          views: 1,
          backdropGradient: attachedMedia.backdropGradient,
        };
      }

      // 3. Status / Long Post + Attached Media (text > 140 chars, multi-line, or optional title)
      return {
        id,
        kind: attachedMedia.type,
        mediaType: attachedMedia.type,
        mediaUrl: attachedMedia.imageUrl,
        imageUrl: attachedMedia.imageUrl,
        durationSec: dur,
        videoDurationSec: dur,
        aspectRatio: attachedMedia.aspectRatio,
        title: hasTitle ? optionalTitle : undefined,
        text: hasText ? trimmedText : undefined,
        statement: hasText ? trimmedText : optionalTitle,
        author: baseAuthor,
        timeAgo: 'Just now',
        sparks: 1,
        views: 1,
        backdropGradient: ['#0C0C10', '#0A0A0D', '#09090B'],
      };
    }

    // 4. Pure Text Post (no media attached)
    const isRichPost =
      trimmedText.length > 140 || hasMultilineOrBreak || hasTitle;

    return {
      id,
      kind: isRichPost ? 'story_text' : 'text_status',
      mediaType: null,
      title: hasTitle ? optionalTitle : undefined,
      text: trimmedText,
      statement: trimmedText,
      author: baseAuthor,
      timeAgo: 'Just now',
      sparks: 1,
      views: 1,
      backdropGradient: ['#0C0C10', '#0A0A0D', '#09090B'],
    };
  };

  const handleSubmitPress = () => {
    if (!canSubmit) return;
    triggerMediumHaptic();
    Keyboard.dismiss();
    submitScale.value = withSequence(
      withSpring(0.92, { damping: 14, stiffness: 360 }),
      withSpring(1, { damping: 14, stiffness: 260 }),
    );
    onPublish(buildUnifiedDraftDrop());
  };

  const submitAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: submitScale.value }],
  }));

  const shutterFlashStyle = useAnimatedStyle(() => ({
    opacity: shutterFlashOpacity.value,
  }));

  const lensAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: lensDriftScale.value }],
  }));

  const inlineReelAnimStyle = useAnimatedStyle(() => ({
    transform:
      attachedMedia?.type === 'reel' ? [{ scale: inlineReelScale.value }] : [],
  }));

  const isCompactWidth = width < 375;
  const activeLens =
    activeDrawer === 'reel'
      ? VIDEO_LENS_SCENES[cameraFacing]
      : PHOTO_LENS_SCENES[cameraFacing];
  const recProgress = Math.min(1, recElapsedMs / MAX_REEL_MS);
  const strokeDashoffset = REC_RING_CIRC * (1 - recProgress);
  const drawerMaxHeight = Math.min(height * 0.78, 590);
  const inlineMediaCurrentSec =
    attachedMedia &&
    (attachedMedia.type === 'reel' || attachedMedia.type === 'video')
      ? Math.min(
          attachedMedia.durationSec,
          Math.floor((inlineMediaElapsedMs + 250) / 1000),
        )
      : 0;
  const inlineMediaDurationLabel = attachedMedia
    ? formatDurationMMSS(attachedMedia.durationSec)
    : '0:10';
  const inlineVideoProgressPct =
    attachedMedia?.type === 'video' && attachedMedia.durationSec > 0
      ? Math.min(
          100,
          (inlineMediaElapsedMs / (attachedMedia.durationSec * 1000)) * 100,
        )
      : 0;
  const toolbarHeight = 52 + Math.max(insets.bottom, 8);
  const showCharCounter = textInput.length > CHAR_COUNTER_THRESHOLD;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.root}
    >
      {/* A. Minimal Top Bar */}
      <View
        style={[
          styles.topBar,
          { paddingTop: Math.max(insets.top, 10) + 6 },
        ]}
      >
        <Pressable
          onPress={() => {
            triggerLightHaptic();
            if (mode === 'seed' && onBack) {
              stopRecordingTimer();
              setIsRecordingReel(false);
              setActiveDrawer(null);
              Keyboard.dismiss();
              onBack();
              return;
            }
            requestBackOrClose();
          }}
          disabled={isSubmitting}
          style={styles.closeCircleBtn}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={
            mode === 'seed'
              ? 'Back to Step 1 Design CTA'
              : 'Close Drop composer'
          }
        >
          <GlassSurface
            borderRadius={20}
            pointerEvents="none"
            style={styles.closeCircleGlass}
          >
            {mode === 'seed' ? (
              <ArrowLeftIcon size={18} color={COLORS.white} />
            ) : (
              <CloseIcon size={18} color={COLORS.white} />
            )}
          </GlassSurface>
        </Pressable>

        <View style={styles.topCenterCol} pointerEvents="none">
          {mode === 'seed' ? (
            <>
              <Text style={styles.seedStepBadgeText} numberOfLines={1}>
                {stepBadge ?? 'Step 2 of 2 · Seed Drop'}
              </Text>
              <View style={styles.seedProgressSegments}>
                <View style={[styles.seedProgressSeg, styles.seedProgressSegActive]} />
                <View style={[styles.seedProgressSeg, styles.seedProgressSegActive]} />
              </View>
            </>
          ) : (
            <Text style={styles.kickerText}>{contextKicker}</Text>
          )}
          <Text
            style={[
              styles.ctaTitle,
              isCompactWidth && styles.ctaTitleCompact,
              mode === 'seed' && styles.ctaTitleSeed,
            ]}
            numberOfLines={1}
          >
            {ctaTitle}
          </Text>
        </View>

        <Pressable
          onPress={handleSubmitPress}
          disabled={!canSubmit}
          accessibilityRole="button"
          accessibilityLabel={submitLabel}
          accessibilityState={{ disabled: !canSubmit }}
        >
          <Animated.View
            style={[
              styles.submitPill,
              isCompactWidth && styles.submitPillCompact,
              !canSubmit && styles.submitPillDisabled,
              submitAnimStyle,
            ]}
          >
            {isSubmitting ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <Text style={styles.submitPillText} numberOfLines={1}>
                {submitLabel}
              </Text>
            )}
          </Animated.View>
        </Pressable>
      </View>

      {/* B. Open Frameless Writing Canvas OR Story Sequence Builder */}
      {isStoryMode ? (
        <View style={styles.storyBuilderRoot}>
          <ScrollView
            style={styles.canvasScroll}
            contentContainerStyle={styles.storyScrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Active Frame Canvas Preview Card */}
            {(() => {
              const safeIdx = Math.min(
                activeStoryFrameIdx,
                Math.max(0, storyDraftFrames.length - 1),
              );
              const activeFrame = storyDraftFrames[safeIdx];
              if (!activeFrame) return null;
              const isPhotoSlide = activeFrame.kind === 'photo';
              const previewCardHeight = Math.min(
                430,
                Math.max(296, Math.round(height * 0.48)),
              );

              return (
                <View style={styles.storyCanvasSection}>
                  <View
                    style={[
                      styles.storyPreviewCard,
                      { height: previewCardHeight },
                    ]}
                  >
                    {/* Header: Frame counter + Photo Slide / Text Slide toggle */}
                    <View style={styles.storyCardTopRow}>
                      <View style={styles.storyFrameBadge}>
                        <StoryFramesIcon size={11} color={COLORS.coralGlow} />
                        <Text style={styles.storyFrameBadgeText}>
                          {`Frame ${safeIdx + 1} / ${storyDraftFrames.length}`}
                        </Text>
                      </View>

                      <View style={styles.storyModePills}>
                        <Pressable
                          onPress={() => {
                            triggerLightHaptic();
                            updateActiveStoryFrame({ kind: 'photo' });
                          }}
                          style={[
                            styles.storyModePill,
                            isPhotoSlide && styles.storyModePillActive,
                          ]}
                          accessibilityRole="tab"
                          accessibilityState={{ selected: isPhotoSlide }}
                          accessibilityLabel="Photo Slide"
                        >
                          <Text
                            style={[
                              styles.storyModePillText,
                              isPhotoSlide && styles.storyModePillTextActive,
                            ]}
                          >
                            Photo Slide
                          </Text>
                        </Pressable>

                        <Pressable
                          onPress={() => {
                            triggerLightHaptic();
                            updateActiveStoryFrame({ kind: 'text' });
                          }}
                          style={[
                            styles.storyModePill,
                            !isPhotoSlide && styles.storyModePillActive,
                          ]}
                          accessibilityRole="tab"
                          accessibilityState={{ selected: !isPhotoSlide }}
                          accessibilityLabel="Text Slide"
                        >
                          <Text
                            style={[
                              styles.storyModePillText,
                              !isPhotoSlide && styles.storyModePillTextActive,
                            ]}
                          >
                            Text Slide
                          </Text>
                        </Pressable>
                      </View>
                    </View>

                    {/* Slide Body */}
                    {isPhotoSlide ? (
                      activeFrame.mediaUrl ? (
                        <View style={styles.storyPhotoStage}>
                          <Image
                            source={{ uri: activeFrame.mediaUrl }}
                            style={styles.storyPhotoImg}
                            resizeMode="cover"
                          />
                          <LinearGradient
                            colors={[
                              'rgba(9, 9, 11, 0.36)',
                              'rgba(9, 9, 11, 0)',
                              'rgba(9, 9, 11, 0.78)',
                            ]}
                            locations={[0, 0.45, 1]}
                            style={StyleSheet.absoluteFill}
                            pointerEvents="none"
                          />

                          <View style={styles.storyPhotoActions}>
                            <Pressable
                              onPress={handlePickStoryPhoto}
                              style={({ pressed }) => [
                                styles.storyPhotoChipBtn,
                                pressed && styles.pressedSoft,
                              ]}
                              accessibilityRole="button"
                              accessibilityLabel="Replace slide photo"
                            >
                              <RetakeIcon size={12} color={COLORS.white} />
                              <Text style={styles.storyPhotoChipText}>Replace</Text>
                            </Pressable>

                            <Pressable
                              onPress={() => {
                                triggerLightHaptic();
                                updateActiveStoryFrame({ mediaUrl: undefined });
                              }}
                              style={({ pressed }) => [
                                styles.storyPhotoClearBtn,
                                pressed && styles.pressedSoft,
                              ]}
                              accessibilityRole="button"
                              accessibilityLabel="Clear slide photo"
                            >
                              <CloseIcon size={13} color={COLORS.white} />
                            </Pressable>
                          </View>

                          <View style={styles.storyPhotoCaptionWrap}>
                            <TextInput
                              value={activeFrame.text}
                              onChangeText={(val) =>
                                updateActiveStoryFrame({ text: val })
                              }
                              placeholder="Add a short caption... (optional)"
                              placeholderTextColor="rgba(255, 255, 255, 0.56)"
                              maxLength={120}
                              style={[
                                styles.storyPhotoCaptionInput,
                                Platform.OS === 'web' &&
                                  ({ outlineStyle: 'none' } as unknown as object),
                              ]}
                              accessibilityLabel="Story photo caption"
                            />
                          </View>
                        </View>
                      ) : (
                        <View style={styles.storyEmptyPhotoStage}>
                          <Pressable
                            onPress={handlePickStoryPhoto}
                            style={({ pressed }) => [
                              styles.choosePhotoBtn,
                              pressed && styles.pressedSoft,
                            ]}
                            accessibilityRole="button"
                            accessibilityLabel="Choose Photo for story slide"
                          >
                            <PhotoFrameIcon size={18} color={COLORS.white} />
                            <Text style={styles.choosePhotoBtnText}>
                              Choose Photo
                            </Text>
                          </Pressable>

                          <Text style={styles.quickSampleLabel}>
                            OR QUICK PICK
                          </Text>

                          <View style={styles.quickSampleRow}>
                            {PHOTO_GALLERY_OPTIONS.slice(0, 4).map((opt) => (
                              <Pressable
                                key={opt.id}
                                onPress={() => {
                                  triggerLightHaptic();
                                  updateActiveStoryFrame({
                                    kind: 'photo',
                                    mediaUrl: opt.imageUrl,
                                  });
                                }}
                                style={({ pressed }) => [
                                  styles.quickSampleTile,
                                  pressed && styles.pressedSoft,
                                ]}
                                accessibilityRole="button"
                                accessibilityLabel={`Pick ${opt.label} photo`}
                              >
                                <Image
                                  source={{ uri: opt.imageUrl }}
                                  style={styles.storyPhotoImg}
                                  resizeMode="cover"
                                />
                              </Pressable>
                            ))}
                          </View>
                        </View>
                      )
                    ) : (
                      <View style={styles.storyTextSlideStage}>
                        <TextInput
                          value={activeFrame.text}
                          onChangeText={(val) =>
                            updateActiveStoryFrame({ text: val })
                          }
                          placeholder="Write your story frame..."
                          placeholderTextColor="rgba(255, 255, 255, 0.36)"
                          multiline
                          maxLength={220}
                          textAlignVertical="center"
                          style={[
                            styles.storyTextSlideInput,
                            Platform.OS === 'web' &&
                              ({ outlineStyle: 'none' } as unknown as object),
                          ]}
                          accessibilityLabel="Story text slide input"
                        />
                      </View>
                    )}
                  </View>

                  {/* Validation helper (< 2 populated frames) */}
                  {validStoryFrames.length < MIN_STORY_FRAMES && (
                    <Text style={styles.storyValidationText}>
                      Add at least 2 frames to publish a Story
                    </Text>
                  )}
                </View>
              );
            })()}
          </ScrollView>

          {/* Compact Horizontal Frame Strip + Reorder Controls directly above toolbar */}
          <View style={styles.storyFrameStripBar}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.storyStripContent}
            >
              {storyDraftFrames.map((frame, idx) => {
                const isSelected = idx === activeStoryFrameIdx;
                const isPopulated =
                  frame.kind === 'photo'
                    ? Boolean(frame.mediaUrl)
                    : frame.text.trim().length > 0;
                return (
                  <View key={frame.id} style={styles.storyThumbWrapper}>
                    <Pressable
                      onPress={() => {
                        triggerLightHaptic();
                        setActiveStoryFrameIdx(idx);
                      }}
                      style={({ pressed }) => [
                        styles.storyThumbBtn,
                        isSelected && styles.storyThumbBtnActive,
                        pressed && styles.pressedSoft,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`Select story frame ${idx + 1}`}
                      accessibilityState={{ selected: isSelected }}
                    >
                      {frame.kind === 'photo' && frame.mediaUrl ? (
                        <Image
                          source={{ uri: frame.mediaUrl }}
                          style={styles.storyThumbImg}
                          resizeMode="cover"
                        />
                      ) : (
                        <View style={styles.storyThumbTextIcon}>
                          <Text style={styles.storyThumbNum}>{idx + 1}</Text>
                        </View>
                      )}
                      <View
                        style={[
                          styles.storyThumbIndexBadge,
                          isPopulated && styles.storyThumbIndexPopulated,
                        ]}
                        pointerEvents="none"
                      >
                        <Text style={styles.storyThumbIndexText}>{idx + 1}</Text>
                      </View>
                    </Pressable>

                    {storyDraftFrames.length > 1 && (
                      <Pressable
                        onPress={() => handleDeleteStoryFrame(idx)}
                        hitSlop={4}
                        style={styles.storyThumbDeleteBtn}
                        accessibilityRole="button"
                        accessibilityLabel={`Delete frame ${idx + 1}`}
                      >
                        <CloseIcon size={9} color={COLORS.white} />
                      </Pressable>
                    )}
                  </View>
                );
              })}

              {storyDraftFrames.length < MAX_STORY_FRAMES && (
                <Pressable
                  onPress={handleAddStoryFrame}
                  style={({ pressed }) => [
                    styles.addFrameTile,
                    pressed && styles.pressedSoft,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Add story frame"
                >
                  <PlusIcon size={14} color={COLORS.coralGlow} />
                  <Text style={styles.addFrameText}>+ Frame</Text>
                </Pressable>
              )}
            </ScrollView>

            {/* Active Frame < / > Reorder Controls */}
            {storyDraftFrames.length > 1 && (
              <View style={styles.reorderGroup}>
                <Pressable
                  onPress={() => handleMoveActiveStoryFrame(-1)}
                  disabled={activeStoryFrameIdx === 0}
                  style={({ pressed }) => [
                    styles.reorderBtn,
                    activeStoryFrameIdx === 0 && styles.reorderBtnDisabled,
                    pressed && styles.pressedSoft,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Move active frame left"
                >
                  <ChevronLeftIcon
                    size={14}
                    color={
                      activeStoryFrameIdx === 0 ? COLORS.zincDim : COLORS.white
                    }
                  />
                </Pressable>
                <Pressable
                  onPress={() => handleMoveActiveStoryFrame(1)}
                  disabled={activeStoryFrameIdx >= storyDraftFrames.length - 1}
                  style={({ pressed }) => [
                    styles.reorderBtn,
                    activeStoryFrameIdx >= storyDraftFrames.length - 1 &&
                      styles.reorderBtnDisabled,
                    pressed && styles.pressedSoft,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Move active frame right"
                >
                  <ChevronRightIcon
                    size={14}
                    color={
                      activeStoryFrameIdx >= storyDraftFrames.length - 1
                        ? COLORS.zincDim
                        : COLORS.white
                    }
                  />
                </Pressable>
              </View>
            )}
          </View>
        </View>
      ) : (
      <ScrollView
        style={styles.canvasScroll}
        contentContainerStyle={styles.canvasContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Clean Author Cue */}
        <View style={styles.authorCueRow}>
          <View
            style={[
              styles.authorAvatar,
              { backgroundColor: user.avatarColor },
            ]}
          >
            <Text style={styles.authorInitials}>{user.initials}</Text>
          </View>
          <Text style={styles.authorMetaText} numberOfLines={1}>
            <Text style={styles.authorHandle}>{user.handle}</Text> · {user.city}
          </Text>
        </View>

        {/* Optional Natural-Case Title Input (Hidden by default) */}
        {showTitleInput && (
          <View style={styles.titleRow}>
            <TextInput
              ref={titleInputRef}
              value={titleInput}
              onChangeText={setTitleInput}
              placeholder="Add a title..."
              placeholderTextColor="rgba(255, 255, 255, 0.34)"
              maxLength={100}
              returnKeyType="next"
              onSubmitEditing={() => bodyInputRef.current?.focus()}
              style={[
                styles.titleInput,
                Platform.OS === 'web' &&
                  ({ outlineStyle: 'none' } as unknown as object),
              ]}
            />
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                setTitleInput('');
                setShowTitleInput(false);
              }}
              hitSlop={8}
              style={styles.titleClearBtn}
              accessibilityRole="button"
              accessibilityLabel="Hide and clear title"
            >
              <CloseIcon size={14} color={COLORS.zincMuted} />
            </Pressable>
          </View>
        )}

        {/* Seamless Borderless Multiline Body Input */}
        <TextInput
          ref={bodyInputRef}
          value={textInput}
          onChangeText={setTextInput}
          placeholder={
            attachedMedia
              ? 'Add a light caption... (optional)'
              : 'Write a thought, story, or attach media...'
          }
          placeholderTextColor="rgba(255, 255, 255, 0.36)"
          multiline
          maxLength={MAX_TEXT_CHARS}
          autoFocus={!initialMediaPicker}
          textAlignVertical="top"
          style={[
            styles.bodyInput,
            attachedMedia ? styles.bodyInputWithMedia : styles.bodyInputEmpty,
            Platform.OS === 'web' &&
              ({ outlineStyle: 'none' } as unknown as object),
          ]}
        />

        {/* Inline Attached Media Preview (Directly beneath Text Input) */}
        {attachedMedia && (
          <View
            style={[
              styles.attachedWrap,
              attachedMedia.type !== 'reel' && styles.attachedWrapNatural,
              attachedMedia.type !== 'reel' && {
                aspectRatio: Math.max(0.8, Math.min(2.0, attachedMedia.aspectRatio)),
              },
            ]}
          >
            <Pressable
              onPress={
                attachedMedia.type === 'reel' || attachedMedia.type === 'video'
                  ? () => {
                      triggerLightHaptic();
                      setIsInlineMediaPlaying((p) => !p);
                    }
                  : undefined
              }
              disabled={attachedMedia.type === 'photo'}
              style={styles.attachedPressArea}
              accessibilityRole={
                attachedMedia.type === 'photo' ? 'none' : 'button'
              }
              accessibilityLabel={
                attachedMedia.type === 'video'
                  ? isInlineMediaPlaying
                    ? 'Pause attached video preview'
                    : 'Play attached video preview'
                  : attachedMedia.type === 'reel'
                    ? isInlineMediaPlaying
                      ? 'Pause attached reel preview'
                      : 'Play attached reel preview'
                    : 'Attached photo preview'
              }
            >
              <Animated.View style={[styles.attachedMediaFill, inlineReelAnimStyle]}>
                <Image
                  source={{ uri: attachedMedia.imageUrl }}
                  style={styles.attachedMediaFill}
                  resizeMode={attachedMedia.type === 'reel' ? 'cover' : 'contain'}
                  onLoad={(e: ImageLoadEvent) => {
                    if (attachedMedia.type === 'reel') return;
                    const measured = extractImageLoadAspectRatio(
                      e,
                      attachedMedia.imageUrl,
                    );
                    if (measured !== null) {
                      setAttachedMedia((prev) =>
                        prev &&
                        prev.imageUrl === attachedMedia.imageUrl &&
                        Math.abs(prev.aspectRatio - measured) > 0.01
                          ? { ...prev, aspectRatio: measured }
                          : prev,
                      );
                    }
                  }}
                />
              </Animated.View>

              {attachedMedia.type === 'video' && (
                <>
                  <View style={styles.attachedReelBadge} pointerEvents="none">
                    <LandscapeVideoIcon size={11} color={COLORS.coralGlow} />
                    <Text style={styles.attachedReelBadgeText}>
                      VIDEO ·{' '}
                      {isInlineMediaPlaying
                        ? `${formatDurationMMSS(inlineMediaCurrentSec)} / ${inlineMediaDurationLabel}`
                        : inlineMediaDurationLabel}
                    </Text>
                  </View>

                  <View style={styles.attachedPlayCenter} pointerEvents="none">
                    <View style={styles.attachedPlayCircle}>
                      {isInlineMediaPlaying ? (
                        <PauseIcon size={18} color={COLORS.white} />
                      ) : (
                        <PlayBadgeIcon size={18} color={COLORS.white} />
                      )}
                    </View>
                  </View>

                  <View style={styles.attachedVideoProgressTrack} pointerEvents="none">
                    <View
                      style={[
                        styles.attachedVideoProgressFill,
                        { width: `${Math.round(inlineVideoProgressPct * 10) / 10}%` },
                      ]}
                    />
                  </View>
                </>
              )}

              {attachedMedia.type === 'reel' && (
                <>
                  <View style={styles.attachedReelBadge} pointerEvents="none">
                    <PlayBadgeIcon size={9.5} color={COLORS.coralGlow} />
                    <Text style={styles.attachedReelBadgeText}>
                      REEL ·{' '}
                      {isInlineMediaPlaying
                        ? `${formatDurationMMSS(inlineMediaCurrentSec)} / ${inlineMediaDurationLabel}`
                        : inlineMediaDurationLabel}
                    </Text>
                  </View>

                  <View style={styles.attachedPlayCenter} pointerEvents="none">
                    <View style={styles.attachedPlayCircle}>
                      {isInlineMediaPlaying ? (
                        <PauseIcon size={18} color={COLORS.white} />
                      ) : (
                        <PlayBadgeIcon size={18} color={COLORS.white} />
                      )}
                    </View>
                  </View>
                </>
              )}
            </Pressable>

            {/* Bottom-Left Replace Glass Chip */}
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                Keyboard.dismiss();
                setShowVideoMenu(false);
                setActiveDrawer(attachedMedia.type);
              }}
              style={({ pressed }) => [
                styles.replaceChipBtn,
                pressed && styles.pressedSoft,
              ]}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`Replace attached ${attachedMedia.type}`}
            >
              <RetakeIcon size={13} color={COLORS.white} />
              <Text style={styles.replaceChipText}>Replace</Text>
            </Pressable>

            {/* Top-Right Translucent Remove Button */}
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                setAttachedMedia(null);
              }}
              style={({ pressed }) => [
                styles.removeMediaBtn,
                pressed && styles.pressedSoft,
              ]}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Remove attached media"
            >
              <CloseIcon size={15} color={COLORS.white} />
            </Pressable>
          </View>
        )}
      </ScrollView>
      )}

      {/* Drop-Up Popover Menu for Video vs. Reel (Anchored above Video icon) */}
      {showVideoMenu && (
        <View style={styles.videoDropUpOverlay} pointerEvents="box-none">
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setShowVideoMenu(false)}
            accessibilityLabel="Dismiss video format menu"
          />
          <Animated.View
            entering={FadeIn.duration(150)}
            style={[
              styles.videoDropUpPopover,
              {
                bottom: toolbarHeight + 10,
                maxWidth: width - 32,
              },
            ]}
          >
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                setShowVideoMenu(false);
                setActiveDrawer('video');
              }}
              style={({ pressed }) => [
                styles.videoDropUpOption,
                pressed && styles.videoDropUpOptionPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Video, Landscape or longer clip"
            >
              <View style={styles.videoDropUpIconBox}>
                <LandscapeVideoIcon size={18} color={COLORS.coralGlow} />
              </View>
              <View style={styles.videoDropUpTextCol}>
                <Text style={styles.videoDropUpTitle}>Video</Text>
                <Text style={styles.videoDropUpSub} numberOfLines={1}>
                  Landscape or longer clip
                </Text>
              </View>
            </Pressable>

            <View style={styles.videoDropUpDivider} />

            <Pressable
              onPress={() => {
                triggerLightHaptic();
                setShowVideoMenu(false);
                setActiveDrawer('reel');
              }}
              style={({ pressed }) => [
                styles.videoDropUpOption,
                pressed && styles.videoDropUpOptionPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Reel, Short vertical loop"
            >
              <View style={styles.videoDropUpIconBox}>
                <VerticalReelIcon size={18} color={COLORS.white} />
              </View>
              <View style={styles.videoDropUpTextCol}>
                <Text style={styles.videoDropUpTitle}>Reel</Text>
                <Text style={styles.videoDropUpSub} numberOfLines={1}>
                  Short vertical loop
                </Text>
              </View>
            </Pressable>
          </Animated.View>
        </View>
      )}

      {/* C. Keyboard-Pinned Attachment Toolbar */}
      <View
        style={[
          styles.toolbar,
          {
            paddingBottom: Math.max(insets.bottom, 8),
            minHeight: toolbarHeight,
          },
        ]}
      >
        <View style={styles.toolbarLeft}>
          <Pressable
            onPress={() => {
              triggerLightHaptic();
              Keyboard.dismiss();
              setIsStoryMode(false);
              setShowVideoMenu(false);
              setActiveDrawer((prev) => (prev === 'photo' ? null : 'photo'));
            }}
            style={({ pressed }) => [
              styles.toolBtn,
              !isStoryMode &&
                (activeDrawer === 'photo' || attachedMedia?.type === 'photo') &&
                styles.toolBtnActive,
              pressed && styles.pressedSoft,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Attach photo"
            accessibilityState={{
              selected:
                !isStoryMode &&
                (activeDrawer === 'photo' || attachedMedia?.type === 'photo'),
            }}
          >
            <PhotoFrameIcon
              size={20}
              color={
                !isStoryMode &&
                (activeDrawer === 'photo' || attachedMedia?.type === 'photo')
                  ? COLORS.coral
                  : COLORS.zincLight
              }
            />
          </Pressable>

          <Pressable
            onPress={() => {
              triggerLightHaptic();
              Keyboard.dismiss();
              setIsStoryMode(false);
              setActiveDrawer(null);
              setShowVideoMenu((open) => !open);
            }}
            style={({ pressed }) => [
              styles.toolBtn,
              styles.videoToolbarBtn,
              !isStoryMode &&
                (showVideoMenu ||
                  activeDrawer === 'video' ||
                  activeDrawer === 'reel' ||
                  attachedMedia?.type === 'video' ||
                  attachedMedia?.type === 'reel') &&
                styles.toolBtnActive,
              pressed && styles.pressedSoft,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Attach video or reel"
            accessibilityState={{
              expanded: showVideoMenu,
              selected:
                !isStoryMode &&
                (showVideoMenu ||
                  activeDrawer === 'video' ||
                  activeDrawer === 'reel' ||
                  attachedMedia?.type === 'video' ||
                  attachedMedia?.type === 'reel'),
            }}
          >
            <VideoIcon
              size={20}
              color={
                !isStoryMode &&
                (showVideoMenu ||
                  activeDrawer === 'video' ||
                  activeDrawer === 'reel' ||
                  attachedMedia?.type === 'video' ||
                  attachedMedia?.type === 'reel')
                  ? COLORS.coral
                  : COLORS.zincLight
              }
            />
            <ChevronUpTinyIcon
              size={9}
              color={
                !isStoryMode &&
                (showVideoMenu ||
                  activeDrawer === 'video' ||
                  activeDrawer === 'reel' ||
                  attachedMedia?.type === 'video' ||
                  attachedMedia?.type === 'reel')
                  ? COLORS.coral
                  : COLORS.zincMuted
              }
            />
          </Pressable>

          <Pressable
            onPress={() => {
              setShowVideoMenu(false);
              handleToggleTitle();
            }}
            style={({ pressed }) => [
              styles.toolBtn,
              !isStoryMode && showTitleInput && styles.toolBtnActive,
              pressed && styles.pressedSoft,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Toggle optional title"
            accessibilityState={{ selected: !isStoryMode && showTitleInput }}
          >
            <TitleTypeIcon
              size={19}
              color={!isStoryMode && showTitleInput ? COLORS.coral : COLORS.zincLight}
            />
          </Pressable>

          <Pressable
            onPress={handleToggleStoryMode}
            style={({ pressed }) => [
              styles.toolBtn,
              isStoryMode && styles.toolBtnActive,
              pressed && styles.pressedSoft,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Build Story sequence"
            accessibilityState={{ selected: isStoryMode }}
          >
            <StoryFramesIcon
              size={19}
              color={isStoryMode ? COLORS.coral : COLORS.zincLight}
            />
          </Pressable>
        </View>

        {!isStoryMode && showCharCounter && (
          <Text
            style={[
              styles.charCounter,
              textInput.length >= MAX_TEXT_CHARS && styles.charCounterLimit,
            ]}
          >
            {textInput.length.toLocaleString('en-US')} / 2,000
          </Text>
        )}
      </View>

      {/* Inline Photo / Video / 10s Reel Picker & Recorder Drawer */}
      {activeDrawer !== null && (
        <View style={styles.drawerOverlay} pointerEvents="box-none">
          <Pressable
            style={styles.drawerBackdrop}
            onPress={() => {
              stopRecordingTimer();
              setIsRecordingReel(false);
              setActiveDrawer(null);
            }}
            accessibilityLabel="Close media picker"
          />

          <View
            style={[
              styles.drawerSheet,
              {
                maxHeight: drawerMaxHeight,
                paddingBottom: Math.max(insets.bottom, 14) + 8,
              },
            ]}
          >
            <View style={styles.drawerHandle} />

            <View style={styles.drawerHeader}>
              <Text style={styles.drawerTitle}>
                {activeDrawer === 'photo'
                  ? 'Add a photo'
                  : activeDrawer === 'video'
                    ? 'Add a video'
                    : 'Add a 10s reel'}
              </Text>

              <View style={styles.drawerHeaderActions}>
                {activeDrawer !== 'video' && (
                  <Pressable
                    onPress={() => {
                      if (isRecordingReel) return;
                      triggerLightHaptic();
                      setCameraFacing((f) => (f === 'rear' ? 'front' : 'rear'));
                    }}
                    style={styles.drawerIconBtn}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel="Flip camera lens"
                  >
                    <FlipCameraIcon size={17} color={COLORS.zincLight} />
                  </Pressable>
                )}

                <Pressable
                  onPress={() => {
                    stopRecordingTimer();
                    setIsRecordingReel(false);
                    setActiveDrawer(null);
                  }}
                  style={styles.drawerIconBtn}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel="Close media picker drawer"
                >
                  <CloseIcon size={17} color={COLORS.zincLight} />
                </Pressable>
              </View>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.drawerScrollContent}
            >
              {activeDrawer === 'video' ? (
                <>
                  {/* Simulated Gallery Import / Long Video Record Trigger */}
                  <Pressable
                    onPress={() => attachVideoOption(RECORDED_GALLERY_VIDEO_SAMPLE)}
                    style={({ pressed }) => [
                      styles.videoRecordTriggerCard,
                      pressed && styles.pressedSoft,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Choose from Gallery or Record Video"
                  >
                    <View style={styles.videoRecordTriggerIcon}>
                      <LandscapeVideoIcon size={20} color={COLORS.coralGlow} />
                    </View>
                    <View style={styles.videoRecordTriggerMeta}>
                      <Text style={styles.videoRecordTriggerTitle}>
                        Choose from Gallery / Record Video
                      </Text>
                      <Text style={styles.videoRecordTriggerSub}>
                        Attach 16:9 widescreen video · 1:12
                      </Text>
                    </View>
                    <View style={styles.videoRecordSelectBadge}>
                      <Text style={styles.videoRecordSelectText}>Select</Text>
                    </View>
                  </Pressable>

                  <Text style={styles.galleryHeading}>LANDSCAPE CLIPS</Text>

                  <View style={styles.videoGalleryGrid}>
                    {LONG_VIDEO_GALLERY_OPTIONS.map((vid) => (
                      <Pressable
                        key={vid.id}
                        onPress={() => attachVideoOption(vid)}
                        style={({ pressed }) => [
                          styles.videoGalleryTile,
                          pressed && styles.pressedSoft,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`Select ${vid.label}, ${formatDurationMMSS(vid.durationSec ?? 84)}`}
                      >
                        <Image
                          source={{ uri: vid.imageUrl }}
                          style={styles.galleryThumbImg}
                          resizeMode="cover"
                        />
                        <LinearGradient
                          colors={['rgba(9,9,11,0.08)', 'rgba(9,9,11,0.90)']}
                          style={styles.galleryScrim}
                        />
                        <View style={styles.videoDurationChip}>
                          <PlayBadgeIcon size={8.5} color={COLORS.coralGlow} />
                          <Text style={styles.videoDurationChipText}>
                            {formatDurationMMSS(vid.durationSec ?? 84)}
                          </Text>
                        </View>
                        <Text style={styles.galleryTileLabel} numberOfLines={1}>
                          {vid.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              ) : (
                <>
                  {/* Simulated Live Camera / 10s Reel Recorder Card */}
                  <View style={styles.viewfinderCard}>
                    <Animated.View style={[StyleSheet.absoluteFill, lensAnimStyle]}>
                      <Image
                        source={{ uri: activeLens.imageUrl }}
                        style={styles.viewfinderImg}
                        resizeMode="cover"
                      />
                    </Animated.View>

                    <LinearGradient
                      colors={[
                        'rgba(9,9,11,0.38)',
                        'rgba(9,9,11,0.12)',
                        'rgba(9,9,11,0.72)',
                      ]}
                      locations={[0, 0.45, 1]}
                      style={StyleSheet.absoluteFill}
                      pointerEvents="none"
                    />

                    <View style={styles.viewfinderTopRow} pointerEvents="none">
                      <View style={styles.lensBadge}>
                        <View
                          style={[
                            styles.recDot,
                            isRecordingReel && styles.recDotLive,
                          ]}
                        />
                        <Text style={styles.lensBadgeText}>
                          {isRecordingReel
                            ? `REC ${formatDurationMMSS(recElapsedMs / 1000)} / 0:10`
                            : activeDrawer === 'photo'
                              ? `${cameraFacing === 'rear' ? 'Rear' : 'Front'} Camera`
                              : 'Hold or tap to record 10s'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.captureControlWrap}>
                      {activeDrawer === 'photo' ? (
                        <Pressable
                          onPress={handlePhotoShutter}
                          accessibilityRole="button"
                          accessibilityLabel="Capture simulated photo"
                        >
                          <View style={styles.shutterRing}>
                            <View style={styles.shutterInner} />
                          </View>
                        </Pressable>
                      ) : (
                        <Pressable
                          onPressIn={handleReelPressIn}
                          onPressOut={handleReelPressOut}
                          onPress={handleReelTap}
                          accessibilityRole="button"
                          accessibilityLabel={
                            isRecordingReel
                              ? 'Stop recording 10s reel'
                              : 'Hold or tap to record 10s reel'
                          }
                        >
                          <View style={styles.recBtnWrap}>
                            <Svg
                              width={REC_RING_SIZE}
                              height={REC_RING_SIZE}
                              style={styles.recRingSvg}
                            >
                              <Circle
                                cx={REC_RING_SIZE / 2}
                                cy={REC_RING_SIZE / 2}
                                r={REC_RING_RADIUS}
                                stroke="rgba(255, 255, 255, 0.25)"
                                strokeWidth={REC_RING_STROKE}
                                fill="none"
                              />
                              <Circle
                                cx={REC_RING_SIZE / 2}
                                cy={REC_RING_SIZE / 2}
                                r={REC_RING_RADIUS}
                                stroke={COLORS.coral}
                                strokeWidth={REC_RING_STROKE}
                                fill="none"
                                strokeDasharray={REC_RING_CIRC}
                                strokeDashoffset={strokeDashoffset}
                                strokeLinecap="round"
                                transform={`rotate(-90 ${REC_RING_SIZE / 2} ${REC_RING_SIZE / 2})`}
                              />
                            </Svg>
                            <View
                              style={[
                                styles.recInner,
                                isRecordingReel && styles.recInnerStop,
                              ]}
                            />
                          </View>
                        </Pressable>
                      )}
                    </View>

                    <Animated.View
                      style={[styles.shutterFlash, shutterFlashStyle]}
                      pointerEvents="none"
                    />
                  </View>

                  {/* Gallery / Clips Grid */}
                  <Text style={styles.galleryHeading}>
                    {activeDrawer === 'photo'
                      ? 'GALLERY MOCKS'
                      : '10S CLIP MOCKS'}
                  </Text>

                  {activeDrawer === 'photo' ? (
                    <View style={styles.galleryGrid}>
                      {PHOTO_GALLERY_OPTIONS.map((item) => (
                        <Pressable
                          key={item.id}
                          onPress={() => attachPhotoOption(item)}
                          style={({ pressed }) => [
                            styles.galleryTile,
                            pressed && styles.pressedSoft,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`Select ${item.label} photo`}
                        >
                          <Image
                            source={{ uri: item.imageUrl }}
                            style={styles.galleryThumbImg}
                            resizeMode="cover"
                          />
                          <LinearGradient
                            colors={['rgba(9,9,11,0)', 'rgba(9,9,11,0.84)']}
                            style={styles.galleryScrim}
                          />
                          <Text style={styles.galleryTileLabel} numberOfLines={1}>
                            {item.label}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  ) : (
                    <View style={styles.clipGrid}>
                      {VIDEO_GALLERY_CLIPS.map((clip) => (
                        <Pressable
                          key={clip.id}
                          onPress={() => attachReelOption(clip)}
                          style={({ pressed }) => [
                            styles.clipTile,
                            pressed && styles.pressedSoft,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`Select ${clip.label} reel`}
                        >
                          <Image
                            source={{ uri: clip.imageUrl }}
                            style={styles.galleryThumbImg}
                            resizeMode="cover"
                          />
                          <LinearGradient
                            colors={['rgba(9,9,11,0.1)', 'rgba(9,9,11,0.88)']}
                            style={styles.galleryScrim}
                          />
                          <View style={styles.clipPlayPill}>
                            <PlayBadgeIcon size={9} color={COLORS.white} />
                          </View>
                          <Text style={styles.galleryTileLabel} numberOfLines={1}>
                            {clip.label}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  )}
                </>
              )}
            </ScrollView>
          </View>
        </View>
      )}

      {/* Compact Dark Glass Discard Confirmation Dialog */}
      {showDiscardConfirm && (
        <View style={styles.confirmOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setShowDiscardConfirm(false)}
          />
          <GlassSurface borderRadius={22} style={styles.confirmCard}>
            <Text style={styles.confirmTitle}>Discard draft?</Text>
            <Text style={styles.confirmBody}>
              Your text and attached media won&apos;t be saved.
            </Text>
            <View style={styles.confirmBtnRow}>
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  setShowDiscardConfirm(false);
                }}
                style={({ pressed }) => [
                  styles.keepEditingBtn,
                  pressed && styles.pressedSoft,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Keep Editing"
              >
                <Text style={styles.keepEditingText}>Keep Editing</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  triggerLightHaptic();
                  setShowDiscardConfirm(false);
                  onClose();
                }}
                style={({ pressed }) => [
                  styles.discardBtn,
                  pressed && styles.pressedSoft,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Discard"
              >
                <Text style={styles.discardText}>Discard</Text>
              </Pressable>
            </View>
          </GlassSurface>
        </View>
      )}
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.obsidian,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 10,
    backgroundColor: COLORS.obsidian,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    gap: 10,
  },
  closeCircleBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeCircleGlass: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(18, 18, 22, 0.72)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  topCenterCol: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
  },
  kickerText: {
    fontFamily: FONTS.medium,
    fontSize: 10.5,
    color: COLORS.zincMuted,
  },
  seedStepBadgeText: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    lineHeight: 13,
    letterSpacing: 0.2,
    color: COLORS.zincLight,
  },
  seedProgressSegments: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    width: 84,
  },
  seedProgressSeg: {
    flex: 1,
    height: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  seedProgressSegActive: {
    backgroundColor: COLORS.coral,
  },
  ctaTitle: {
    marginTop: 1,
    fontFamily: FONTS.extraBold,
    fontSize: 12.5,
    letterSpacing: 0.45,
    color: COLORS.white,
    textAlign: 'center',
  },
  ctaTitleCompact: {
    fontSize: 11.5,
  },
  ctaTitleSeed: {
    marginTop: 4,
  },
  submitPill: {
    minWidth: 72,
    height: 36,
    paddingHorizontal: 18,
    borderRadius: 18,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.coral,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
  },
  submitPillCompact: {
    minWidth: 64,
    paddingHorizontal: 14,
  },
  submitPillDisabled: {
    opacity: 0.36,
    shadowOpacity: 0,
  },
  submitPillText: {
    fontFamily: FONTS.extraBold,
    fontSize: 13.5,
    color: COLORS.white,
  },
  canvasScroll: {
    flex: 1,
  },
  canvasContent: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
  },
  authorCueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  authorAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authorInitials: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.white,
  },
  authorMetaText: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.zincMuted,
  },
  authorHandle: {
    fontFamily: FONTS.semiBold,
    color: COLORS.zincLight,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  titleInput: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 20,
    lineHeight: 26,
    color: COLORS.white,
    paddingVertical: 4,
    paddingHorizontal: 0,
  },
  titleClearBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyInput: {
    fontFamily: FONTS.regular,
    fontSize: 17,
    lineHeight: 25,
    color: COLORS.white,
    paddingVertical: 4,
    paddingHorizontal: 0,
  },
  bodyInputEmpty: {
    minHeight: 160,
  },
  bodyInputWithMedia: {
    minHeight: 74,
  },
  attachedWrap: {
    marginTop: 14,
    height: 220,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    backgroundColor: '#09090B',
    position: 'relative',
  },
  attachedWrapNatural: {
    height: undefined,
    width: '100%',
    maxHeight: 340,
  },
  attachedVideoProgressTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  attachedVideoProgressFill: {
    height: '100%',
    backgroundColor: COLORS.coral,
  },
  attachedPressArea: {
    width: '100%',
    height: '100%',
  },
  attachedMediaFill: {
    width: '100%',
    height: '100%',
  },
  attachedReelBadge: {
    position: 'absolute',
    top: 11,
    left: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(9, 9, 11, 0.74)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  attachedReelBadgeText: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  attachedPlayCenter: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachedPlayCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(18, 18, 22, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  replaceChipBtn: {
    position: 'absolute',
    bottom: 11,
    left: 11,
    minHeight: 34,
    paddingHorizontal: 11,
    borderRadius: 17,
    backgroundColor: 'rgba(18, 18, 22, 0.80)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  replaceChipText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: COLORS.white,
  },
  removeMediaBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(9, 9, 11, 0.74)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolbar: {
    paddingHorizontal: 12,
    paddingTop: 4,
    backgroundColor: COLORS.obsidian,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.10)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toolbarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  toolBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoToolbarBtn: {
    width: 52,
    flexDirection: 'row',
    gap: 3,
    paddingHorizontal: 8,
  },
  toolBtnActive: {
    backgroundColor: 'rgba(255, 79, 43, 0.12)',
  },
  // Video vs Reel Drop-Up Popover Menu
  videoDropUpOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 32,
  },
  videoDropUpPopover: {
    position: 'absolute',
    left: 52,
    width: 244,
    borderRadius: 16,
    backgroundColor: 'rgba(18, 18, 22, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.48,
    shadowRadius: 18,
    elevation: 14,
  },
  videoDropUpOption: {
    minHeight: 54,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  videoDropUpOptionPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  videoDropUpIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoDropUpTextCol: {
    flex: 1,
    minWidth: 0,
  },
  videoDropUpTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.white,
  },
  videoDropUpSub: {
    marginTop: 1,
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.zincMuted,
  },
  videoDropUpDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    marginHorizontal: 12,
  },
  charCounter: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.zincMuted,
    paddingRight: 8,
    fontVariant: ['tabular-nums'],
  },
  charCounterLimit: {
    color: COLORS.coralGlow,
  },
  // Inline Media Picker Drawer
  drawerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'flex-end',
    zIndex: 35,
  },
  drawerBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.68)',
  },
  drawerSheet: {
    backgroundColor: '#121216',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingTop: 10,
    paddingHorizontal: 16,
  },
  drawerHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    alignSelf: 'center',
    marginBottom: 10,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  drawerTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 17,
    color: COLORS.white,
  },
  drawerHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  drawerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerScrollContent: {
    paddingBottom: 10,
    gap: 14,
  },
  viewfinderCard: {
    height: 168,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#09090B',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    justifyContent: 'space-between',
    padding: 12,
    position: 'relative',
  },
  viewfinderImg: {
    width: '100%',
    height: '100%',
  },
  viewfinderTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lensBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(9, 9, 11, 0.70)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  recDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: COLORS.zincMuted,
  },
  recDotLive: {
    backgroundColor: COLORS.coral,
  },
  lensBadgeText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  captureControlWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterRing: {
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 3,
    borderColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  shutterInner: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.white,
  },
  recBtnWrap: {
    width: REC_RING_SIZE,
    height: REC_RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recRingSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  recInner: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.coral,
  },
  recInnerStop: {
    width: 24,
    height: 24,
    borderRadius: 6,
  },
  shutterFlash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.white,
  },
  galleryHeading: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    letterSpacing: 1.05,
    color: COLORS.zincMuted,
  },
  galleryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  galleryTile: {
    width: '31.5%',
    flexGrow: 1,
    height: 86,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    justifyContent: 'flex-end',
    padding: 6,
    position: 'relative',
  },
  clipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  clipTile: {
    width: '48%',
    flexGrow: 1,
    height: 92,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    justifyContent: 'flex-end',
    padding: 8,
    position: 'relative',
  },
  videoRecordTriggerCard: {
    minHeight: 62,
    borderRadius: 15,
    paddingHorizontal: 13,
    paddingVertical: 11,
    backgroundColor: 'rgba(255, 79, 43, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255, 79, 43, 0.34)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  videoRecordTriggerIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: 'rgba(255, 79, 43, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoRecordTriggerMeta: {
    flex: 1,
    minWidth: 0,
  },
  videoRecordTriggerTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.white,
  },
  videoRecordTriggerSub: {
    marginTop: 2,
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.zincMuted,
  },
  videoRecordSelectBadge: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.coral,
  },
  videoRecordSelectText: {
    fontFamily: FONTS.extraBold,
    fontSize: 11.5,
    color: COLORS.white,
  },
  videoGalleryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  videoGalleryTile: {
    width: '48%',
    flexGrow: 1,
    aspectRatio: 16 / 9,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    justifyContent: 'flex-end',
    padding: 8,
    position: 'relative',
    backgroundColor: '#0E0E12',
  },
  videoDurationChip: {
    position: 'absolute',
    top: 7,
    left: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(9, 9, 11, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  videoDurationChipText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  galleryThumbImg: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  galleryScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 38,
  },
  galleryTileLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 10.5,
    color: COLORS.white,
  },
  clipPlayPill: {
    position: 'absolute',
    top: 7,
    left: 7,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(18, 18, 22, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 1.5,
  },
  // Discard Draft Dialog
  confirmOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 26,
    zIndex: 50,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 320,
    padding: 20,
    backgroundColor: 'rgba(18, 18, 22, 0.96)',
    borderColor: 'rgba(255, 255, 255, 0.14)',
    gap: 10,
  },
  confirmTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 17,
    color: COLORS.white,
  },
  confirmBody: {
    fontFamily: FONTS.regular,
    fontSize: 13.5,
    lineHeight: 19,
    color: COLORS.zincMuted,
  },
  confirmBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  keepEditingBtn: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  keepEditingText: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.white,
  },
  discardBtn: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  discardText: {
    fontFamily: FONTS.extraBold,
    fontSize: 13.5,
    color: COLORS.white,
  },
  pressedSoft: {
    opacity: 0.84,
    transform: [{ scale: 0.975 }],
  },
  // Story Sequence Builder
  storyBuilderRoot: {
    flex: 1,
  },
  storyScrollContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 14,
  },
  storyCanvasSection: {
    alignItems: 'center',
    gap: 10,
  },
  storyPreviewCard: {
    width: '100%',
    maxWidth: 336,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#111114',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  storyCardTopRow: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: 'rgba(18, 18, 22, 0.88)',
    zIndex: 4,
  },
  storyFrameBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  storyFrameBadgeText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.zincLight,
    fontVariant: ['tabular-nums'],
  },
  storyModePills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  storyModePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  storyModePillActive: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.white,
  },
  storyModePillText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
    color: COLORS.zincLight,
  },
  storyModePillTextActive: {
    color: COLORS.obsidian,
  },
  storyPhotoStage: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#0E0E12',
  },
  storyPhotoImg: {
    width: '100%',
    height: '100%',
  },
  storyPhotoActions: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  storyPhotoChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  storyPhotoChipText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11.5,
    color: COLORS.white,
  },
  storyPhotoClearBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(18, 18, 22, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyPhotoCaptionWrap: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(9, 9, 11, 0.68)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  storyPhotoCaptionInput: {
    fontFamily: FONTS.medium,
    fontSize: 13.5,
    color: COLORS.white,
    paddingVertical: 2,
  },
  storyEmptyPhotoStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    gap: 12,
    backgroundColor: '#0E0E12',
  },
  choosePhotoBtn: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 79, 43, 0.18)',
    borderWidth: 1,
    borderColor: COLORS.coralBorder,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  choosePhotoBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: COLORS.white,
  },
  quickSampleLabel: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    letterSpacing: 1,
    color: COLORS.zincMuted,
  },
  quickSampleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  quickSampleTile: {
    width: 60,
    height: 76,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  storyTextSlideStage: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    backgroundColor: COLORS.obsidian,
  },
  storyTextSlideInput: {
    fontFamily: FONTS.semiBold,
    fontSize: 20,
    lineHeight: 29,
    color: COLORS.white,
    textAlign: 'center',
    minHeight: 140,
  },
  storyValidationText: {
    fontFamily: FONTS.medium,
    fontSize: 12.5,
    color: COLORS.zincMuted,
    textAlign: 'center',
  },
  storyFrameStripBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: '#0C0C10',
    gap: 8,
  },
  storyStripContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingRight: 8,
  },
  storyThumbWrapper: {
    position: 'relative',
    paddingTop: 4,
    paddingRight: 4,
  },
  storyThumbBtn: {
    width: 46,
    height: 62,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#16161B',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    position: 'relative',
  },
  storyThumbBtnActive: {
    borderColor: COLORS.coral,
  },
  storyThumbImg: {
    width: '100%',
    height: '100%',
  },
  storyThumbTextIcon: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#121216',
  },
  storyThumbNum: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.zincLight,
    fontVariant: ['tabular-nums'],
  },
  storyThumbIndexBadge: {
    position: 'absolute',
    left: 4,
    bottom: 4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    backgroundColor: 'rgba(9, 9, 11, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyThumbIndexPopulated: {
    backgroundColor: COLORS.coral,
  },
  storyThumbIndexText: {
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    color: COLORS.white,
    fontVariant: ['tabular-nums'],
  },
  storyThumbDeleteBtn: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(18, 18, 22, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addFrameTile: {
    height: 62,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.coralBorder,
    backgroundColor: 'rgba(255, 79, 43, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    marginTop: 4,
  },
  addFrameText: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    color: COLORS.coralGlow,
  },
  reorderGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  reorderBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reorderBtnDisabled: {
    opacity: 0.45,
  },
});
