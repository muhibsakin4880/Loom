import React, { useMemo, useRef } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useViewportDimensions } from '../../utils/webLayout';
import { EdgeInsets } from 'react-native-safe-area-context';
import { DiscoverCreatorItem } from '../../data/creatorProfiles';
import { CtaChannel } from '../../types/loom';
import { COLORS, FONTS } from '../../theme/tokens';
import { SmoothTransitionOverlay } from '../common/SmoothTransitionOverlay';
import { ArrowLeftIcon } from '../icons/LoomIcons';
import { CreatorCatalogueCard, LoomCatalogueCard } from './DiscoverCards';

export type DiscoverCatalogueModalPayload =
  | {
      kind: 'creators';
      title: string;
      creators: DiscoverCreatorItem[];
    }
  | {
      kind: 'looms';
      title: string;
      looms: CtaChannel[];
    };

interface DiscoverCatalogueModalProps {
  visible: boolean;
  payload: DiscoverCatalogueModalPayload | null;
  insets: EdgeInsets;
  followedCreators: string[];
  tunedInLoomIds: string[];
  dismissedDiscoverIds: string[];
  isHigherModalOpen?: boolean;
  onClose: () => void;
  onPressCreator: (handle: string) => void;
  onPressLoom: (channel: CtaChannel) => void;
  onToggleFollow: (handle: string) => void;
  onToggleTuneIn: (channel: CtaChannel) => void;
  onRemoveCreator: (handle: string) => void;
  onRemoveLoom: (channelId: string) => void;
}

export const DiscoverCatalogueModal: React.FC<DiscoverCatalogueModalProps> =
  React.memo(
    ({
      visible,
      payload,
      insets,
      followedCreators,
      tunedInLoomIds,
      dismissedDiscoverIds,
      isHigherModalOpen = false,
      onClose,
      onPressCreator,
      onPressLoom,
      onToggleFollow,
      onToggleTuneIn,
      onRemoveCreator,
      onRemoveLoom,
    }) => {
      const { width } = useViewportDimensions();
      const cachedPayloadRef = useRef<DiscoverCatalogueModalPayload | null>(null);
      if (payload) {
        cachedPayloadRef.current = payload;
      }
      const activePayload = payload ?? cachedPayloadRef.current;

      const colWidth = Math.floor((width - 28 - 12) / 2);
      const posterGridHeight = Math.max(206, Math.round(colWidth * 1.18));

      const dismissedSet = useMemo(
        () => new Set(dismissedDiscoverIds),
        [dismissedDiscoverIds],
      );
      const visibleCreators = useMemo(
        () =>
          activePayload?.kind === 'creators'
            ? activePayload.creators.filter(
                (c) => !dismissedSet.has(`creator:${c.handle}`),
              )
            : [],
        [activePayload, dismissedSet],
      );
      const visibleLooms = useMemo(
        () =>
          activePayload?.kind === 'looms'
            ? activePayload.looms.filter(
                (ch) => !dismissedSet.has(`loom:${ch.id}`),
              )
            : [],
        [activePayload, dismissedSet],
      );

      return (
        <SmoothTransitionOverlay
          visible={visible && payload !== null}
          variant="push"
          zIndex={62}
          isHigherModalOpen={isHigherModalOpen}
          onClose={onClose}
        >
          {({ requestClose }) =>
            activePayload ? (
              <View style={styles.overlay}>
                <View
                  style={[
                    styles.stickyHeader,
                    { paddingTop: Math.max(insets.top, 12) + 6 },
                  ]}
                >
                  <Pressable
                    onPress={requestClose}
                    style={({ pressed }) => [
                      styles.backBtn,
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Close ${activePayload.title} catalogue`}
                  >
                    <ArrowLeftIcon size={18} color={COLORS.white} />
                  </Pressable>

                  <View style={styles.headerCenter}>
                    <Text style={styles.headerTitle} numberOfLines={1}>
                      {activePayload.title}
                    </Text>
                    <Text style={styles.headerCount}>
                      {activePayload.kind === 'creators'
                        ? `${visibleCreators.length} creators`
                        : `${visibleLooms.length} Looms`}
                    </Text>
                  </View>

                  <View style={styles.headerSpacer} />
                </View>

                {activePayload.kind === 'creators' ? (
                  <FlatList
                    data={visibleCreators}
                    keyExtractor={(item) => item.handle}
                    numColumns={2}
                    initialNumToRender={6}
                    maxToRenderPerBatch={6}
                    windowSize={5}
                    removeClippedSubviews={Platform.OS !== 'web'}
                    columnWrapperStyle={styles.gridRow}
                    contentContainerStyle={[
                      styles.gridContent,
                      { paddingBottom: Math.max(insets.bottom, 24) + 28 },
                    ]}
                    showsVerticalScrollIndicator={false}
                    renderItem={({ item }) => (
                      <CreatorCatalogueCard
                        creator={item}
                        isFollowing={followedCreators.includes(item.handle)}
                        cardWidth={colWidth}
                        isRail={false}
                        onPressCard={onPressCreator}
                        onToggleFollow={onToggleFollow}
                        onRemove={onRemoveCreator}
                      />
                    )}
                    ListEmptyComponent={
                      <View style={styles.emptyBox}>
                        <Text style={styles.emptyTitle}>
                          No more suggestions right now
                        </Text>
                        <Text style={styles.emptySub}>
                          Return to Discover or search by topic and @username.
                        </Text>
                      </View>
                    }
                  />
                ) : (
                  <FlatList
                    data={visibleLooms}
                    keyExtractor={(item) => item.id}
                    numColumns={2}
                    initialNumToRender={6}
                    maxToRenderPerBatch={6}
                    windowSize={5}
                    removeClippedSubviews={Platform.OS !== 'web'}
                    columnWrapperStyle={styles.gridRow}
                    contentContainerStyle={[
                      styles.gridContent,
                      { paddingBottom: Math.max(insets.bottom, 24) + 28 },
                    ]}
                    showsVerticalScrollIndicator={false}
                    renderItem={({ item }) => (
                      <LoomCatalogueCard
                        channel={item}
                        isTunedIn={tunedInLoomIds.includes(item.id)}
                        cardWidth={colWidth}
                        cardHeight={posterGridHeight}
                        isRail={false}
                        onPressCard={onPressLoom}
                        onToggleTuneIn={onToggleTuneIn}
                        onRemove={onRemoveLoom}
                      />
                    )}
                    ListEmptyComponent={
                      <View style={styles.emptyBox}>
                        <Text style={styles.emptyTitle}>
                          No more Looms right now
                        </Text>
                        <Text style={styles.emptySub}>
                          Return to Discover or launch your own Loom.
                        </Text>
                      </View>
                    }
                  />
                )}
              </View>
            ) : null
          }
        </SmoothTransitionOverlay>
      );
    },
  );

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: COLORS.obsidian,
  },
  stickyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: 'rgba(9, 9, 11, 0.96)',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(18, 18, 22, 0.84)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  headerTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 16.5,
    color: COLORS.white,
    letterSpacing: -0.2,
  },
  headerCount: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.zincMuted,
    marginTop: 1,
  },
  headerSpacer: {
    width: 40,
  },
  gridContent: {
    paddingHorizontal: 14,
    paddingTop: 14,
    gap: 12,
  },
  gridRow: {
    justifyContent: 'space-between',
    gap: 12,
  },
  emptyBox: {
    marginTop: 40,
    padding: 24,
    borderRadius: 16,
    backgroundColor: 'rgba(18, 18, 22, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
    alignItems: 'center',
  },
  emptyTitle: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: COLORS.white,
  },
  emptySub: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: COLORS.zincMuted,
    marginTop: 4,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.96 }],
  },
});
