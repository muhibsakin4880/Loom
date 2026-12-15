import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { EdgeInsets } from 'react-native-safe-area-context';
import { AppTab } from '../../types/loom';
import { COLORS, FONTS } from '../../theme/tokens';
import {
  DiscoverIcon,
  HomeIcon,
  PlusIcon,
  ProfileIcon,
} from '../icons/LoomIcons';

interface BottomNavBarProps {
  insets: EdgeInsets;
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
}

export function getBottomNavHeight(insets: EdgeInsets): number {
  return 54 + Math.max(insets.bottom, 10);
}

export const BottomNavBar: React.FC<BottomNavBarProps> = React.memo(({
  insets,
  activeTab,
  onSelectTab,
}) => {
  const paddingBottom = Math.max(insets.bottom, 10);

  const webGlass =
    Platform.OS === 'web'
      ? ({ backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)' } as unknown as object)
      : undefined;

  return (
    <View style={[styles.dock, { paddingBottom }, webGlass]}>
      <View style={styles.row}>
        {/* Home */}
        <Pressable
          onPress={() => onSelectTab('home')}
          style={styles.navItem}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'home' }}
        >
          <HomeIcon
            size={21}
            color={activeTab === 'home' ? COLORS.white : COLORS.zincMuted}
            filled={activeTab === 'home'}
          />
          <Text
            style={[
              styles.navLabel,
              activeTab === 'home' && styles.navLabelActive,
            ]}
          >
            Home
          </Text>
          {activeTab === 'home' && <View style={styles.activeDot} />}
        </Pressable>

        {/* Discover */}
        <Pressable
          onPress={() => onSelectTab('discover')}
          style={styles.navItem}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'discover' }}
        >
          <DiscoverIcon
            size={21}
            color={activeTab === 'discover' ? COLORS.white : COLORS.zincMuted}
            filled={activeTab === 'discover'}
          />
          <Text
            style={[
              styles.navLabel,
              activeTab === 'discover' && styles.navLabelActive,
            ]}
          >
            Discover
          </Text>
          {activeTab === 'discover' && <View style={styles.activeDot} />}
        </Pressable>

        {/* + New Loom (subtle elevated accent styling) */}
        <Pressable
          onPress={() => onSelectTab('create')}
          style={styles.navItem}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'create' }}
        >
          <View
            style={[
              styles.newLoomBadge,
              activeTab === 'create' && styles.newLoomBadgeActive,
            ]}
          >
            <PlusIcon size={16} color={COLORS.white} />
          </View>
          <Text
            style={[
              styles.navLabel,
              styles.newLoomLabel,
              activeTab === 'create' && styles.navLabelActive,
            ]}
          >
            New Loom
          </Text>
        </Pressable>

        {/* Profile */}
        <Pressable
          onPress={() => onSelectTab('profile')}
          style={styles.navItem}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'profile' }}
        >
          <ProfileIcon
            size={21}
            color={activeTab === 'profile' ? COLORS.white : COLORS.zincMuted}
            filled={activeTab === 'profile'}
          />
          <Text
            style={[
              styles.navLabel,
              activeTab === 'profile' && styles.navLabelActive,
            ]}
          >
            Profile
          </Text>
          {activeTab === 'profile' && <View style={styles.activeDot} />}
        </Pressable>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  dock: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(11, 11, 15, 0.90)',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.12)',
    paddingTop: 6,
    zIndex: 40,
  },
  row: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    position: 'relative',
  },
  navLabel: {
    marginTop: 3,
    fontFamily: FONTS.medium,
    fontSize: 10.5,
    color: COLORS.zincMuted,
    letterSpacing: 0.1,
  },
  navLabelActive: {
    fontFamily: FONTS.semiBold,
    color: COLORS.white,
  },
  activeDot: {
    position: 'absolute',
    bottom: -3,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.coral,
  },
  newLoomBadge: {
    width: 30,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(255, 79, 43, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255, 122, 89, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  newLoomBadgeActive: {
    backgroundColor: COLORS.coral,
    borderColor: COLORS.coralGlow,
  },
  newLoomLabel: {
    color: COLORS.zincLight,
  },
});
