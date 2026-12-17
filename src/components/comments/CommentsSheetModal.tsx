import React, {
  ComponentRef,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  FlatList,
  Image,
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
import * as ImagePicker from 'expo-image-picker';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { EdgeInsets } from 'react-native-safe-area-context';
import {
  CtaChannel,
  CommentDraft,
  CommentMediaType,
  DropComment,
  DropItem,
} from '../../types/loom';
import { COLORS, FONTS } from '../../theme/tokens';
import { SmoothTransitionOverlay } from '../common/SmoothTransitionOverlay';
import {
  CameraIcon,
  CloseIcon,
  SendArrowIcon,
  SparkIcon,
} from '../icons/LoomIcons';
import { formatCompactCount } from '../../utils/format';
import { triggerLightHaptic } from '../../utils/haptics';
import { GIF_REACTIONS, filterGifReactions } from '../../data/gifReactions';
import { PHOTO_GALLERY_OPTIONS } from '../../data/mockCaptureAssets';

export interface CommentsTargetEntry {
  channel: CtaChannel;
  drop: DropItem;
}

interface CommentsSheetModalProps {
  entry: CommentsTargetEntry | null;
  insets: EdgeInsets;
  currentUserHandle?: string | null;
  followedCreators?: string[];
  isHigherModalOpen: boolean;
  /** Incremented by the parent after a comment is published. */
  publishedSignal: number;
  onClose: () => void;
  onPostComment: (
    channel: CtaChannel,
    drop: DropItem,
    draft: CommentDraft,
  ) => void;
  onToggleSpark: (
    channel: CtaChannel,
    drop: DropItem,
    commentId: string,
  ) => void;
  onOpenCreatorProfile: (handle: string) => void;
}

const MAX_COMMENT_CHARS = 500;
const QUICK_PHOTOS = PHOTO_GALLERY_OPTIONS.slice(0, 4);

/* -------------------------------------------------------------------------- */
/* Comment row                                                                 */
/* -------------------------------------------------------------------------- */

interface CommentRowProps {
  comment: DropComment;
  onPressAvatar: (handle: string) => void;
  onToggleSpark: (id: string) => void;
  onPreviewMedia: (uri: string) => void;
}

const CommentRow: React.FC<CommentRowProps> = React.memo(
  ({ comment, onPressAvatar, onToggleSpark, onPreviewMedia }) => {
    const [avatarFailed, setAvatarFailed] = useState(false);
    const [mediaFailed, setMediaFailed] = useState(false);
    const sparkScale = useSharedValue(1);
    const prevSparkedRef = useRef(Boolean(comment.isSparked));

    useEffect(() => {
      if (comment.isSparked && !prevSparkedRef.current) {
        sparkScale.value = withSpring(1.3, { damping: 10, stiffness: 360 });
        sparkScale.value = withTiming(1, { duration: 180 });
      }
      prevSparkedRef.current = Boolean(comment.isSparked);
    }, [comment.isSparked, sparkScale]);

    const sparkStyle = useAnimatedStyle(() => ({
      transform: [{ scale: sparkScale.value }],
    }));

    const initials = comment.authorHandle
      .replace(/^@/, '')
      .slice(0, 2)
      .toUpperCase();
    const hasMedia = Boolean(comment.mediaUrl) && !mediaFailed;

    const handleSpark = () => {
      triggerLightHaptic();
      sparkScale.value = withTiming(0.86, { duration: 90 });
      sparkScale.value = withTiming(1, { duration: 150 });
      onToggleSpark(comment.id);
    };

    return (
      <View style={styles.row}>
        <Pressable
          onPress={() => {
            triggerLightHaptic();
            onPressAvatar(comment.authorHandle);
          }}
          hitSlop={6}
          style={({ pressed }) => [
            styles.avatarWrap,
            pressed && styles.pressedSoft,
          ]}
          accessibilityRole="button"
          accessibilityLabel={`Open profile ${comment.authorHandle}`}
        >
          {comment.authorAvatar && !avatarFailed ? (
            <Image
              source={{ uri: comment.authorAvatar }}
              style={styles.avatar}
              onError={() => setAvatarFailed(true)}
            />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarInitials}>{initials}</Text>
            </View>
          )}
        </Pressable>

        <View style={styles.rowBody}>
          <View style={styles.rowMeta}>
            <Text style={styles.handle} numberOfLines={1}>
              {comment.authorHandle}
            </Text>
            <Text style={styles.time} numberOfLines={1}>
              {comment.createdAt}
            </Text>
          </View>

          {comment.text ? (
            <Text style={styles.commentText}>{comment.text}</Text>
          ) : null}

          {hasMedia ? (
            <Pressable
              onPress={() => {
                triggerLightHaptic();
                onPreviewMedia(comment.mediaUrl!);
              }}
              hitSlop={4}
              style={({ pressed }) => [
                styles.thumbWrap,
                pressed && styles.pressedSoft,
              ]}
              accessibilityRole="button"
              accessibilityLabel={
                comment.mediaType === 'gif'
                  ? 'Preview GIF comment'
                  : 'Preview photo comment'
              }
            >
              <Image
                source={{ uri: comment.mediaUrl }}
                style={styles.thumb}
                resizeMode="cover"
                onError={() => setMediaFailed(true)}
              />
              {comment.mediaType === 'gif' ? (
                <View style={styles.gifBadge}>
                  <Text style={styles.gifBadgeText}>GIF</Text>
                </View>
              ) : null}
            </Pressable>
          ) : null}
        </View>

        <Pressable
          onPress={handleSpark}
          hitSlop={6}
          style={({ pressed }) => [
            styles.sparkWrap,
            pressed && styles.pressedSoft,
          ]}
          accessibilityRole="button"
          accessibilityState={{ selected: Boolean(comment.isSparked) }}
          accessibilityLabel={`Spark comment by ${comment.authorHandle}, ${comment.sparksCount} sparks`}
        >
          <Animated.View style={sparkStyle}>
            <SparkIcon
              size={14}
              color={comment.isSparked ? COLORS.coral : COLORS.zincMuted}
              filled={Boolean(comment.isSparked)}
            />
          </Animated.View>
          <Text
            style={[
              styles.sparkCount,
              comment.isSparked && styles.sparkCountActive,
            ]}
          >
            {formatCompactCount(comment.sparksCount)}
          </Text>
        </Pressable>
      </View>
    );
  },
);

/* -------------------------------------------------------------------------- */
/* Sheet                                                                      */
/* -------------------------------------------------------------------------- */

export const CommentsSheetModal: React.FC<CommentsSheetModalProps> =
  React.memo(
    ({
      entry: propEntry,
      insets,
      currentUserHandle = null,
      followedCreators = [],
      isHigherModalOpen,
      publishedSignal,
      onClose,
      onPostComment,
      onToggleSpark,
      onOpenCreatorProfile,
    }) => {
      const { height } = useWindowDimensions();
      const cachedEntryRef = useRef<CommentsTargetEntry | null>(null);
      if (propEntry) cachedEntryRef.current = propEntry;
      const activeEntry = propEntry ?? cachedEntryRef.current;
      const visible = propEntry !== null;

      const [text, setText] = useState('');
      const [staged, setStaged] = useState<CommentDraft | null>(null);
      const [showGifTray, setShowGifTray] = useState(false);
      const [gifQuery, setGifQuery] = useState('');
      const [showQuickPhotos, setShowQuickPhotos] = useState(false);
      const [previewUri, setPreviewUri] = useState<string | null>(null);
      const listRef = useRef<FlatList<DropComment>>(null);
      const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
      const lastDropIdRef = useRef<string | null>(null);
      const lastSignalRef = useRef(publishedSignal);
      const requestCloseRef = useRef<() => void>(onClose);
      requestCloseRef.current = onClose;
      const dragY = useSharedValue(0);

      const comments = useMemo(
        () => activeEntry?.drop.comments ?? [],
        [activeEntry],
      );
      const gifs = useMemo(() => filterGifReactions(gifQuery), [gifQuery]);
      const commentAccess = activeEntry?.drop.commentAccess ?? 'everyone';
      const isDropAuthor =
        Boolean(currentUserHandle) &&
        activeEntry?.drop.author.handle === currentUserHandle;
      const isCommentsOff = commentAccess === 'off';
      const isFollowersOnlyBlocked =
        commentAccess === 'followers' &&
        !isDropAuthor &&
        (!currentUserHandle ||
          !followedCreators.includes(activeEntry?.drop.author.handle ?? ''));
      const canComment = !isCommentsOff && !isFollowersOnlyBlocked;
      const canSend =
        canComment && (text.trim().length > 0 || Boolean(staged?.mediaUrl));

      useEffect(() => {
        if (visible && propEntry && lastDropIdRef.current !== propEntry.drop.id) {
          lastDropIdRef.current = propEntry.drop.id;
          setText('');
          setStaged(null);
          setShowGifTray(false);
          setGifQuery('');
          setShowQuickPhotos(false);
          setPreviewUri(null);
          dragY.value = 0;
        }
      }, [dragY, propEntry, visible]);

      // A successful post clears the composer and reveals the new comment.
      useEffect(() => {
        if (publishedSignal !== lastSignalRef.current) {
          lastSignalRef.current = publishedSignal;
          setText('');
          setStaged(null);
          setShowGifTray(false);
          requestAnimationFrame(() => {
            listRef.current?.scrollToOffset({ offset: 0, animated: true });
          });
        }
      }, [publishedSignal]);

      const triggerClose = useCallback(() => {
        triggerLightHaptic();
        Keyboard.dismiss();
        requestCloseRef.current();
      }, []);

      const panGesture = Gesture.Pan()
        .activeOffsetY([8, 8])
        .onUpdate((e) => {
          dragY.value = e.translationY > 0 ? e.translationY : e.translationY * 0.12;
        })
        .onEnd((e) => {
          if (e.translationY > 90 || e.velocityY > 560) {
            runOnJS(triggerClose)();
          } else {
            dragY.value = withSpring(0, { damping: 20, stiffness: 260 });
          }
        });

      const sheetStyle = useAnimatedStyle(() => ({
        transform: [{ translateY: dragY.value }],
      }));

      const stagePhoto = useCallback(async () => {
        triggerLightHaptic();
        // Expo Web has no native photo library — use the inline quick-pick
        // fallback directly. Native keeps the real system picker untouched.
        if (Platform.OS === 'web') {
          setShowQuickPhotos(true);
          setShowGifTray(false);
          return;
        }
        try {
          const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: false,
            quality: 0.8,
          });
          if (!result.canceled && result.assets?.[0]?.uri) {
            setStaged({ mediaType: 'photo', mediaUrl: result.assets[0].uri });
            setShowGifTray(false);
            setShowQuickPhotos(false);
          } else {
            setShowQuickPhotos((v) => !v);
          }
        } catch {
          setShowQuickPhotos(true);
        }
      }, []);

      const stageGif = useCallback((url: string) => {
        triggerLightHaptic();
        setStaged({ mediaType: 'gif', mediaUrl: url });
        setShowGifTray(false);
        inputRef.current?.focus();
      }, []);

      const handleSend = useCallback(() => {
        if (!canSend || !activeEntry) return;
        triggerLightHaptic();
        const draft: CommentDraft = {
          text: text.trim() || undefined,
          mediaType: staged?.mediaType ?? undefined,
          mediaUrl: staged?.mediaUrl ?? undefined,
        };
        onPostComment(activeEntry.channel, activeEntry.drop, draft);
      }, [activeEntry, canSend, onPostComment, staged, text]);

      const handleToggleSpark = useCallback(
        (commentId: string) => {
          if (!activeEntry) return;
          onToggleSpark(activeEntry.channel, activeEntry.drop, commentId);
        },
        [activeEntry, onToggleSpark],
      );

      const renderRow = useCallback(
        ({ item }: { item: DropComment }) => (
          <CommentRow
            comment={item}
            onPressAvatar={onOpenCreatorProfile}
            onToggleSpark={handleToggleSpark}
            onPreviewMedia={setPreviewUri}
          />
        ),
        [handleToggleSpark, onOpenCreatorProfile],
      );

      const sheetHeight = Math.min(
        Math.round(height * 0.75),
        height - Math.max(insets.top, 10) - 12,
      );

      return (
        <SmoothTransitionOverlay
          visible={visible}
          variant="sheet"
          zIndex={87}
          alignContent="bottom"
          isHigherModalOpen={isHigherModalOpen}
          onBeginClose={() => Keyboard.dismiss()}
          onClose={onClose}
        >
          {() =>
            activeEntry ? (
              <Animated.View
                style={[styles.sheet, { height: sheetHeight }, sheetStyle]}
              >
                {/* Header is the only drag zone. */}
                <GestureDetector gesture={panGesture}>
                  <View style={styles.headerZone}>
                    <View style={styles.dragHandle} />
                    <View style={styles.headerRow}>
                      <View style={styles.headerTitleWrap}>
                        <Text style={styles.headerTitle}>Comments</Text>
                        <Text style={styles.headerCount}>{comments.length}</Text>
                      </View>
                      <Pressable
                        onPress={triggerClose}
                        hitSlop={8}
                        style={({ pressed }) => [
                          styles.closeBtn,
                          pressed && styles.pressedSoft,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel="Close comments"
                      >
                        <CloseIcon size={17} color={COLORS.zincLight} />
                      </Pressable>
                    </View>
                  </View>
                </GestureDetector>

                <FlatList
                  ref={listRef}
                  style={styles.list}
                  data={comments}
                  renderItem={renderRow}
                  keyExtractor={(item) => item.id}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.listContent}
                  ListEmptyComponent={
                    <View style={styles.empty}>
                      <Text style={styles.emptyText}>
                        No comments yet — be the first to comment.
                      </Text>
                    </View>
                  }
                />

                {/* GIF picker tray */}
                {showGifTray ? (
                  <View style={styles.gifTray}>
                    <View style={styles.gifSearchWrap}>
                      <TextInput
                        value={gifQuery}
                        onChangeText={setGifQuery}
                        placeholder="Search GIFs..."
                        placeholderTextColor={COLORS.zincDim}
                        style={styles.gifSearch}
                        accessibilityLabel="Search GIFs"
                      />
                      <Pressable
                        onPress={() => {
                          triggerLightHaptic();
                          setShowGifTray(false);
                        }}
                        hitSlop={6}
                        accessibilityRole="button"
                        accessibilityLabel="Close GIF picker"
                      >
                        <CloseIcon size={14} color={COLORS.zincMuted} />
                      </Pressable>
                    </View>
                    <ScrollView
                      showsVerticalScrollIndicator={false}
                      style={styles.gifScroll}
                    >
                      <View style={styles.gifGrid}>
                        {gifs.map((item) => (
                          <Pressable
                            key={item.id}
                            onPress={() => stageGif(item.url)}
                            style={({ pressed }) => [
                              styles.gifTile,
                              pressed && styles.pressedSoft,
                            ]}
                            accessibilityRole="button"
                            accessibilityLabel={`Attach ${item.label} GIF`}
                          >
                            <Image
                              source={{ uri: item.url }}
                              style={styles.gifImage}
                              resizeMode="cover"
                            />
                            <Text style={styles.gifLabel} numberOfLines={1}>
                              {item.label}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </ScrollView>
                  </View>
                ) : null}

                {/* Staged attachment preview */}
                {staged?.mediaUrl ? (
                  <View style={styles.stagedStrip}>
                    <Image
                      source={{ uri: staged.mediaUrl }}
                      style={styles.stagedThumb}
                      resizeMode="cover"
                    />
                    <Text style={styles.stagedLabel}>
                      {staged.mediaType === 'gif'
                        ? 'GIF attached'
                        : 'Photo attached'}
                    </Text>
                    <Pressable
                      onPress={() => {
                        triggerLightHaptic();
                        setStaged(null);
                      }}
                      hitSlop={8}
                      style={({ pressed }) => pressed && styles.pressedSoft}
                      accessibilityRole="button"
                      accessibilityLabel="Remove attachment"
                    >
                      <CloseIcon size={14} color={COLORS.zincMuted} />
                    </Pressable>
                  </View>
                ) : null}

                {/* Quick-pick photos for instant preview testing */}
                {showQuickPhotos ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.quickStrip}
                  >
                    {QUICK_PHOTOS.map((item) => (
                      <Pressable
                        key={item.id}
                        onPress={() => {
                          triggerLightHaptic();
                          setStaged({ mediaType: 'photo', mediaUrl: item.imageUrl });
                          setShowQuickPhotos(false);
                        }}
                        style={({ pressed }) => [
                          styles.quickThumb,
                          pressed && styles.pressedSoft,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`Attach ${item.label} photo`}
                      >
                        <Image
                          source={{ uri: item.imageUrl }}
                          style={styles.quickThumb}
                          resizeMode="cover"
                        />
                      </Pressable>
                    ))}
                  </ScrollView>
                ) : null}

                {/* Composer (or calm access notice when comments are restricted) */}
                <KeyboardAvoidingView
                  behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                  style={[
                    styles.composerWrap,
                    { paddingBottom: Math.max(insets.bottom, 8) + 4 },
                  ]}
                >
                  {!canComment ? (
                    <View
                      testID="comments-restricted-banner"
                      style={styles.restrictedBanner}
                    >
                      <Text style={styles.restrictedBannerText}>
                        {isCommentsOff
                          ? 'Comments are turned off for this Drop.'
                          : `Only followers of ${activeEntry.drop.author.handle} can comment.`}
                      </Text>
                    </View>
                  ) : (
                  <View style={styles.composerRow}>
                    <Pressable
                      onPress={stagePhoto}
                      hitSlop={4}
                      style={({ pressed }) => [
                       styles.toolBtn,
                       pressed && styles.pressedSoft,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Attach photo"
                    >
                      <CameraIcon size={19} color={COLORS.zincLight} />
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        triggerLightHaptic();
                        setShowGifTray((v) => !v);
                        setShowQuickPhotos(false);
                      }}
                      hitSlop={4}
                      style={({ pressed }) => [
                        styles.gifToolBtn,
                        pressed && styles.pressedSoft,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Open GIF picker"
                    >
                      <Text style={styles.gifToolText}>GIF</Text>
                    </Pressable>
                    <TextInput
                      ref={inputRef}
                      value={text}
                      onChangeText={(value) =>
                        setText(value.slice(0, MAX_COMMENT_CHARS))
                      }
                      placeholder="Add a comment..."
                      placeholderTextColor={COLORS.zincDim}
                      multiline
                      maxLength={MAX_COMMENT_CHARS}
                      style={styles.input}
                      accessibilityLabel="Add a comment"
                    />
                    <Pressable
                      onPress={handleSend}
                      disabled={!canSend}
                      hitSlop={4}
                      style={({ pressed }) => [
                        styles.sendBtn,
                        !canSend && styles.sendBtnDisabled,
                        pressed && canSend && styles.pressedSoft,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Send comment"
                      accessibilityState={{ disabled: !canSend }}
                    >
                      <SendArrowIcon size={16} color={COLORS.white} />
                    </Pressable>
                  </View>
                  )}
                  <View style={styles.homeIndicator} />
                </KeyboardAvoidingView>

                {/* Lightweight preview — same overlay, no extra modal stack. */}
                {previewUri ? (
                  <Pressable
                    style={styles.previewOverlay}
                    onPress={() => setPreviewUri(null)}
                    accessibilityRole="button"
                    accessibilityLabel="Close media preview"
                  >
                    <View style={styles.previewClose}>
                      <CloseIcon size={18} color={COLORS.white} />
                    </View>
                    <Image
                      source={{ uri: previewUri }}
                      style={styles.previewImage}
                      resizeMode="contain"
                    />
                  </Pressable>
                ) : null}
              </Animated.View>
            ) : null
          }
        </SmoothTransitionOverlay>
      );
    },
  );

const styles = StyleSheet.create({
  sheet: {
    width: '100%',
    alignSelf: 'center',
    backgroundColor: COLORS.obsidian,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    overflow: 'hidden',
  },
  headerZone: { paddingTop: 10, paddingHorizontal: 18 },
  dragHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    marginBottom: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.10)',
  },
  headerTitleWrap: { flexDirection: 'row', alignItems: 'baseline', gap: 7 },
  headerTitle: {
    color: COLORS.white,
    fontFamily: FONTS.extraBold,
    fontSize: 18,
  },
  headerCount: {
    color: COLORS.zincMuted,
    fontFamily: FONTS.medium,
    fontSize: 13,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  pressedSoft: { opacity: 0.82 },

  list: { flex: 1, minHeight: 0 },
  listContent: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 12 },
  row: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.07)',
  },
  avatarWrap: { width: 32, height: 32, borderRadius: 16, overflow: 'hidden' },
  avatar: { width: 32, height: 32, borderRadius: 16 },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.coral,
  },
  avatarInitials: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 11,
  },
  rowBody: { flex: 1, minWidth: 0, gap: 5 },
  rowMeta: { flexDirection: 'row', alignItems: 'baseline', gap: 7 },
  handle: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    flexShrink: 1,
  },
  time: {
    color: COLORS.zincMuted,
    fontFamily: FONTS.regular,
    fontSize: 11,
  },
  commentText: {
    color: 'rgba(255, 255, 255, 0.88)',
    fontFamily: FONTS.regular,
    fontSize: 14.5,
    lineHeight: 20,
  },
  thumbWrap: {
    width: 210,
    height: 140,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#141418',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  thumb: { width: 210, height: 140 },
  gifBadge: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(18, 18, 22, 0.86)',
  },
  gifBadgeText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: 9.5,
    letterSpacing: 0.6,
  },
  sparkWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 38,
    gap: 3,
  },
  sparkCount: {
    color: COLORS.zincMuted,
    fontFamily: FONTS.semiBold,
    fontSize: 11,
  },
  sparkCountActive: { color: COLORS.coral },
  empty: { paddingVertical: 36, alignItems: 'center' },
  emptyText: {
    color: COLORS.zincMuted,
    fontFamily: FONTS.regular,
    fontSize: 13,
    textAlign: 'center',
  },

  gifTray: {
    height: 220,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.10)',
    backgroundColor: '#0B0B0E',
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  gifSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  gifSearch: {
    flex: 1,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingHorizontal: 12,
    color: COLORS.white,
    fontFamily: FONTS.regular,
    fontSize: 12.5,
  },
  gifScroll: { flex: 1 },
  gifGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: '100%',
    gap: 8,
  },
  gifTile: {
    width: '31%',
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#141418',
  },
  gifImage: {
    width: '100%',
    height: 70,
  },
  gifLabel: {
    color: COLORS.zincLight,
    fontFamily: FONTS.medium,
    fontSize: 10,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },

  stagedStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  stagedThumb: {
    width: 54,
    height: 54,
    borderRadius: 12,
    backgroundColor: '#141418',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  stagedLabel: {
    flex: 1,
    color: COLORS.zincLight,
    fontFamily: FONTS.medium,
    fontSize: 12.5,
  },
  quickStrip: { maxHeight: 62, paddingHorizontal: 16, paddingBottom: 8 },
  quickThumb: {
    width: 54,
    height: 54,
    borderRadius: 12,
    marginRight: 8,
    backgroundColor: '#141418',
  },

  composerWrap: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.10)',
    backgroundColor: 'rgba(18, 18, 22, 0.86)',
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  composerRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  toolBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gifToolBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  gifToolText: {
    color: COLORS.white,
    fontFamily: FONTS.extraBold,
    fontSize: 10,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 40,
    maxHeight: 84,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingHorizontal: 14,
    paddingVertical: 9,
    color: COLORS.white,
    fontFamily: FONTS.regular,
    fontSize: 13.5,
    textAlignVertical: 'top',
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.coral,
  },
  sendBtnDisabled: { backgroundColor: 'rgba(255, 79, 43, 0.28)' },
  restrictedBanner: {
    minHeight: 42,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  restrictedBannerText: {
    fontFamily: FONTS.medium,
    fontSize: 12.5,
    color: COLORS.zincMuted,
    textAlign: 'center',
  },
  homeIndicator: {
    alignSelf: 'center',
    width: 108,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    marginTop: 6,
    marginBottom: 8,
  },

  previewOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(9, 9, 11, 0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  previewClose: {
    position: 'absolute',
    top: 20,
    right: 16,
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    zIndex: 11,
  },
  previewImage: { width: '100%', height: '80%' },
});
