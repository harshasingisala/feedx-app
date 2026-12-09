import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { FeedxAlert } from '@/context/DialogContext';
import { useRouter } from 'expo-router';
import { safeBack } from '@/utils/navigation';
import { Ionicons, FontAwesome5, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGamification } from '@/context/GamificationContext';
import { useTheme } from '@/context/ThemeContext';
import { FONT_FAMILY, RADIUS } from '@/constants/theme';
import { useUser } from '@/context/UserContext';
import { RewardItem, convertTokensToGoldCoins } from '@/services/gamificationService';
import CertificateModal from '@/components/ui/CertificateModal';
import AnimatedNumber from '@/components/ui/AnimatedNumber';

const CATEGORIES = ['ALL', 'CERTIFICATE', 'AWARD'];

const MILESTONES = [
  { coins: 5, tokens: 5000, reward: 'FEEDX Verified Learner Certificate', icon: 'award' },
  { coins: 10, tokens: 10000, reward: 'FEEDX Academic Excellence Certific...', icon: 'award' },
  { coins: 50, tokens: 50000, reward: 'Annual FEEDX Excellence...', icon: 'trophy' },
];

const RewardCardGraphic = ({ cost }: { cost: number }) => {
  const { colors } = useTheme();
  if (cost === 5) {
    return (
      <View style={[styles.graphicBox, { backgroundColor: colors.blueTint, borderWidth: 1, borderColor: colors.activeBlueLens }]}>
        <View style={styles.badgeLeftGraphic}>
          <FontAwesome5 name="award" size={28} color={colors.orange} />
          <Text style={[styles.badgeCostText, { color: colors.textPrimary }]}>5 Coins</Text>
        </View>
        <View style={[styles.certCardGraphic, { borderColor: colors.orange }]}>
          <Text style={styles.certBrand}>FEEDX</Text>
          <Text style={[styles.certTitleGraphic, { color: colors.orangeDark }]}>VERIFIED LEARNER</Text>
          <Text style={styles.certSubGraphic}>CERTIFICATE</Text>
        </View>
      </View>
    );
  }

  if (cost === 10) {
    return (
      <View style={[styles.graphicBox, { backgroundColor: colors.blueTint, borderWidth: 1, borderColor: colors.activeBlueLens }]}>
        <View style={styles.badgeLeftGraphic}>
          <FontAwesome5 name="award" size={28} color={colors.primary} />
          <Text style={[styles.badgeCostText, { color: colors.textPrimary }]}>10 Coins</Text>
        </View>
        <View style={[styles.certCardGraphic, { borderColor: colors.primary }]}>
          <Text style={styles.certBrand}>FEEDX</Text>
          <Text style={[styles.certTitleGraphic, { color: colors.primary }]}>ACADEMIC EXCELLENCE</Text>
          <Text style={styles.certSubGraphic}>GOLD SEAL CERTIFICATE</Text>
        </View>
      </View>
    );
  }

  if (cost === 30) {
    return (
      <View style={[styles.graphicBox, { backgroundColor: colors.orangeTint, borderWidth: 1, borderColor: colors.orange }]}>
        <View style={styles.badgeLeftGraphic}>
          <FontAwesome5 name="award" size={28} color={colors.orangeDark} />
          <Text style={[styles.badgeCostText, { color: colors.textPrimary }]}>30 Coins</Text>
        </View>
        <View style={styles.bundleGraphicBox}>
          <FontAwesome5 name="award" size={34} color={colors.orangeDark} />
          <View style={{ alignItems: 'center', marginTop: 4 }}>
            <Text style={[styles.awardTextGraphic, { color: colors.orangeDark }]}>FEEDX REWARD</Text>
            <Text style={[styles.awardSubGraphic, { color: colors.textSecondary }]}>EXCLUSIVE RECOGNITION</Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.graphicBox, { backgroundColor: colors.blueTint, borderWidth: 1, borderColor: colors.activeBlueLens }]}>
      <View style={styles.badgeLeftGraphic}>
        <FontAwesome5 name="trophy" size={28} color={colors.primary} />
        <Text style={[styles.badgeCostText, { color: colors.textPrimary }]}>50 Coins</Text>
      </View>
      <View style={styles.trophyGraphicBox}>
        <FontAwesome5 name="trophy" size={34} color={colors.orange} />
        <View style={{ alignItems: 'center', marginTop: 4 }}>
          <Text style={[styles.awardTextGraphic, { color: colors.primary }]}>EXCELLENCE AWARD</Text>
          <Text style={[styles.awardSubGraphic, { color: colors.textSecondary }]}>PREMIUM RECOGNITION</Text>
        </View>
      </View>
    </View>
  );
};

export default function RewardsScreen() {
  const { wallet, streak, catalog, transactions, redemptions, redeemCatalogItem, refreshGamification } = useGamification();
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useUser();

  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedItem, setSelectedItem] = useState<RewardItem | null>(null);
  const [redeeming, setRedeeming] = useState<boolean>(false);
  const [converting, setConverting] = useState<boolean>(false);
  const [showHistoryModal, setShowHistoryModal] = useState<boolean>(false);

  const [certModalVisible, setCertModalVisible] = useState(false);
  const [activeCertType, setActiveCertType] = useState<'verified_learner' | 'excellence'>('verified_learner');
  const [activeCertId, setActiveCertId] = useState<string>('');

  React.useEffect(() => {
    refreshGamification();
  }, [refreshGamification]);

  // Currencies: Spendable Tokens from student_wallets (SSOT) and Gold Coins
  const tokens = wallet?.tokens !== undefined
    ? wallet.tokens
    : (user?.tokens !== undefined ? user.tokens : (streak?.xp_points ?? user?.xp_points ?? 0));

  const coins = wallet?.gold_coins !== undefined
    ? wallet.gold_coins
    : (user?.gold_coins ?? user?.coins ?? 0);

  // Exact 4 rewards fallback if catalog is loading
  const EXACT_FALLBACK: RewardItem[] = [
    {
      id: 'cat_5_coins',
      title: 'FEEDX VERIFIED LEARNER CERTIFICATE',
      description: 'Official verified digital learner certificate signed by FEEDX.',
      coin_cost: 5,
      category: 'certificate',
      stock: -1,
      is_active: true,
    },
    {
      id: 'cat_10_coins',
      title: 'FEEDX CERTIFICATE OF EXCELLENCE',
      description: 'Official FEEDX Certificate of Excellence with Gold Seal & Special Recognition.',
      coin_cost: 10,
      category: 'certificate',
      stock: -1,
      is_active: true,
    },
    {
      id: 'cat_30_coins',
      title: 'PREMIUM LEARNING BUNDLE & PASS',
      description: 'Exclusive access to premium skill modules, workshops & event passes.',
      coin_cost: 30,
      category: 'bundle',
      stock: 50,
      is_active: true,
    },
    {
      id: 'cat_50_coins',
      title: 'ANNUAL EXCELLENCE AWARD + GRAND PRIZE',
      description: 'Annual FEEDX Excellence Trophy, certificate & premium tech prize.',
      coin_cost: 50,
      category: 'ticket',
      stock: 10,
      is_active: true,
    },
  ];

  const displayCatalog = catalog && catalog.length >= 4 ? catalog : EXACT_FALLBACK;

  const filteredCatalog = displayCatalog.filter((item) => {
    if (selectedCategory === 'ALL') return true;
    if (selectedCategory === 'CERTIFICATE') {
      return (item.category || '').toLowerCase() === 'certificate';
    }
    if (selectedCategory === 'AWARD') {
      return ['award', 'ticket', 'bundle'].includes((item.category || '').toLowerCase());
    }
    return true;
  });

  const progressPct = Math.min(100, Math.round(((tokens % 1000) / 1000) * 100));
  const toNextCoin = 1000 - (tokens % 1000);

  const handleConvertSpecific = async (tokensToConvert: number) => {
    if (tokens < 1000) {
      FeedxAlert.alert(
        'Insufficient Tokens',
        `You need at least 1,000 tokens to exchange for a Gold Coin.\n\nYour Current Balance: ${tokens.toLocaleString()} Tokens.`,
        undefined,
        { type: 'warning' }
      );
      return;
    }

    const coinsToGet = Math.floor(tokensToConvert / 1000);
    const usedTokens = coinsToGet * 1000;

    FeedxAlert.alert(
      'Exchange Tokens',
      `Exchange ${usedTokens.toLocaleString()} Tokens for ${coinsToGet} Gold Coin(s)?\n\nRate: 1,000 Tokens = 1 Gold Coin`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Exchange Now',
          onPress: async () => {
            setConverting(true);
            try {
              const res = await convertTokensToGoldCoins(user?.id || '', usedTokens);
              if (res.success) {
                await refreshGamification();
                FeedxAlert.alert('Exchange Complete', res.message, undefined, { type: 'success' });
              } else {
                FeedxAlert.alert('Exchange Unavailable', res.message, undefined, { type: 'warning' });
              }
            } catch (err: any) {
              FeedxAlert.alert('Exchange Failed', err.message || 'Failed to convert tokens.', undefined, { type: 'error' });
            } finally {
              setConverting(false);
            }
          },
        },
      ]
    );
  };

  const handleActionItem = async (item: RewardItem) => {
    const isCert = (item.category || '').toLowerCase() === 'certificate' ||
      item.id.toLowerCase().includes('cert') ||
      item.title.toLowerCase().includes('certificate');

    const coinCost = item.coin_cost;
    const tokenCost = coinCost * 1000;
    const effectiveTotalTokens = (coins * 1000) + tokens;

    const existingRedemption = (redemptions || []).find(
      (r) => r.reward_id === item.id || (r.reward_id && r.reward_id === item.title)
    );
    const isTxRedeemed = (transactions || []).some(
      (t) => t.activity_type === 'redemption' && t.reference_id === item.id
    );
    const isAlreadyRedeemed = Boolean(existingRedemption || isTxRedeemed);

    // If it's a certificate and already redeemed, show certificate directly
    if (isCert && isAlreadyRedeemed) {
      const type = item.coin_cost >= 10 || item.title.toLowerCase().includes('excellence')
        ? 'excellence'
        : 'verified_learner';
      setActiveCertType(type);
      setActiveCertId(existingRedemption?.certificate_id || `FX-${type === 'excellence' ? 'EX' : 'VL'}-001`);
      setCertModalVisible(true);
      return;
    }

    // If user has insufficient balance to unlock
    if (coins < coinCost && effectiveTotalTokens < tokenCost) {
      FeedxAlert.alert(
        'Certificate Locked',
        `The "${item.title}" requires ${coinCost} Gold Coins (${tokenCost.toLocaleString()} Task Tokens).\n\n• Your Balance: ${coins} Gold Coins & ${tokens.toLocaleString()} Tokens\n• Tokens Needed: ${(tokenCost - effectiveTotalTokens).toLocaleString()} more Tokens.\n\nEarn tokens by completing daily missions, quizzes and tasks to unlock this reward!`,
        [{ text: 'Got It', style: 'default' }],
        { type: 'warning' }
      );
      return;
    }

    // User has enough tokens or coins to redeem/exchange: open redemption modal
    setSelectedItem(item);
  };

  const handleConfirmRedeem = async () => {
    if (!selectedItem) return;

    const coinCost = selectedItem.coin_cost;
    const tokenCost = coinCost * 1000;
    const effectiveTotalTokens = (coins * 1000) + tokens;

    if (coins < coinCost && effectiveTotalTokens < tokenCost) {
      FeedxAlert.alert(
        'Insufficient Balance',
        `You do not have enough tokens or gold coins to redeem "${selectedItem.title}".\n\n• Required: ${coinCost} Gold Coins (${tokenCost.toLocaleString()} Tokens)\n• Your Balance: ${coins} Gold Coins & ${tokens.toLocaleString()} Tokens`,
        undefined,
        { type: 'error' }
      );
      setSelectedItem(null);
      return;
    }

    setRedeeming(true);
    try {
      if (coins < coinCost) {
        const neededCoins = coinCost - coins;
        const tokensToExchange = neededCoins * 1000;
        const convRes = await convertTokensToGoldCoins(user?.id || '', tokensToExchange);
        if (!convRes.success) {
          FeedxAlert.alert('Exchange Failed', convRes.message || 'Unable to exchange tokens.', undefined, { type: 'error' });
          setRedeeming(false);
          return;
        }
      }

      const res = await redeemCatalogItem(selectedItem.id);
      if (res.success) {
        const itemCategory = (selectedItem.category || '').toLowerCase();
        const itemId = (selectedItem.id || '').toLowerCase();
        const itemTitle = (selectedItem.title || '').toLowerCase();
        setSelectedItem(null);

        await refreshGamification();

        if (itemCategory === 'certificate' || itemId.includes('cert') || itemTitle.includes('certificate')) {
          const type = selectedItem.coin_cost >= 10 || itemTitle.includes('excellence') ? 'excellence' : 'verified_learner';
          setActiveCertType(type);
          setActiveCertId(res.certificate_id || '');
          setCertModalVisible(true);
        } else {
          FeedxAlert.alert('Reward Redeemed', `You successfully redeemed ${selectedItem.title}.`, undefined, { type: 'success' });
        }
      } else {
        FeedxAlert.alert('Redemption Failed', res.message || 'Unable to redeem item.', undefined, { type: 'error' });
      }
    } catch (err: any) {
      FeedxAlert.alert('Error', err.message || 'Something went wrong.', undefined, { type: 'error' });
    } finally {
      setRedeeming(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 44 : 12) }]}>
      {/* Top Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => safeBack('/(tabs)')}>
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>FEEDX Wallet & Rewards Store</Text>
        <TouchableOpacity style={styles.historyBtn} onPress={() => setShowHistoryModal(true)}>
          <MaterialCommunityIcons name="receipt-text-outline" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* 1. FEEDX Dual Currency Wallet Hero Card */}
        <View style={[styles.walletCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.walletHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="wallet" size={20} color={colors.primary} style={{ marginRight: 8 }} />
              <Text style={[styles.walletLabel, { color: colors.textPrimary }]}>FEEDX Dual Currency Wallet</Text>
            </View>
            <View style={[styles.goldBadge, { backgroundColor: colors.orangeTint, borderColor: colors.orange }]}>
              <Text style={[styles.goldBadgeText, { color: colors.orangeDark }]}>Gold Tier</Text>
            </View>
          </View>

          {/* Dual Currency Balances Row */}
          <View style={styles.dualCurrencyRow}>
            {/* Left Card: Task Tokens */}
            <View style={[styles.tokenBox, { backgroundColor: colors.blueTint, borderColor: colors.activeBlueLens }]}>
              <View style={styles.currencyBoxHeader}>
                <Ionicons name="flash" size={15} color={colors.primary} />
                <Text style={[styles.tokenBoxTitle, { color: colors.primary }]}>TASK TOKENS</Text>
              </View>
              <Text style={[styles.currencyNumber, { color: colors.textPrimary }]}>{tokens.toLocaleString()}</Text>
              <Text style={[styles.currencySubtext, { color: colors.textSecondary }]}>Collected from Tasks</Text>
            </View>

            {/* Right Card: Gold Coins */}
            <View style={[styles.coinBox, { backgroundColor: colors.orangeTint, borderColor: colors.orange }]}>
              <View style={styles.currencyBoxHeader}>
                <FontAwesome5 name="coins" size={13} color={colors.orangeDark} />
                <Text style={[styles.coinBoxTitle, { color: colors.orangeDark }]}>GOLD COINS</Text>
              </View>
              <Text style={[styles.currencyNumber, { color: colors.textPrimary }]}>{coins.toLocaleString()}</Text>
              <Text style={[styles.coinSubtext, { color: colors.orangeDark }]}>1 Coin = 1,000 Tokens</Text>
            </View>
          </View>

          {/* Progress Box toward Next Gold Coin */}
          <View style={[styles.progressBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.progressHeaderRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="sparkles" size={15} color={colors.primary} />
                <Text style={[styles.progressTitle, { color: colors.textPrimary }]}>Progress to Next Gold Coin</Text>
              </View>
              <View style={[styles.progressPill, { backgroundColor: colors.blueTint }]}>
                <Text style={[styles.progressPillText, { color: colors.primary }]}>{progressPct}%</Text>
              </View>
            </View>

            {/* Progress Bar */}
            <View style={[styles.tokenProgressTrack, { backgroundColor: colors.border }]}>
              <View style={[styles.tokenProgressFill, { width: `${progressPct}%`, backgroundColor: colors.primary }]} />
            </View>

            {/* 3 Stats Breakdown Columns */}
            <View style={styles.statsThreeRow}>
              <View style={[styles.miniStatCard, { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }]}>
                <Text style={[styles.miniStatLabel, { color: colors.textMuted }]}>TOKEN BALANCE</Text>
                <Text style={[styles.miniStatValueWhite, { color: colors.textPrimary }]}>{tokens.toLocaleString()}</Text>
              </View>
              <View style={[styles.miniStatCardGold, { backgroundColor: colors.orangeTint }]}>
                <Text style={[styles.miniStatLabelGold, { color: colors.orangeDark }]}>COINS EARNED</Text>
                <Text style={[styles.miniStatValueGold, { color: colors.orangeDark }]}>{coins} Coins</Text>
              </View>
              <View style={[styles.miniStatCardGreen, { backgroundColor: colors.blueTint }]}>
                <Text style={[styles.miniStatLabelGreen, { color: colors.primary }]}>TO NEXT COIN</Text>
                <Text style={[styles.miniStatValueGreen, { color: colors.primary }]}>{toNextCoin.toLocaleString()}</Text>
              </View>
            </View>

            <Text style={[styles.progressFooterSubtext, { color: colors.textSecondary }]}>
              Collect {toNextCoin.toLocaleString()} more tokens to unlock your next Gold Coin (1,000 Tokens = 1 Gold Coin).
            </Text>
          </View>
        </View>

        {/* 2. Token to Coin Exchange Card */}
        <View style={[styles.exchangeCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.exchangeHeaderRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[styles.exchangeIconWrap, { backgroundColor: colors.orangeTint }]}>
                <FontAwesome5 name="exchange-alt" size={12} color={colors.orangeDark} />
              </View>
              <Text style={[styles.exchangeTitle, { color: colors.textPrimary }]}>Token to Coin Exchange</Text>
            </View>
            <View style={[styles.ratePill, { backgroundColor: colors.blueTint }]}>
              <Text style={[styles.ratePillText, { color: colors.primary }]}>1,000 Tokens = 1 Coin</Text>
            </View>
          </View>

          <Text style={[styles.exchangeDesc, { color: colors.textSecondary }]}>
            Convert your earned Task Tokens into Gold Coins to unlock digital certificates and in-app recognition. Rewards are earn-only, non-transferable, and not convertible to cash.
          </Text>

          <TouchableOpacity
            style={[
              styles.exchangeActionBtn,
              { backgroundColor: tokens >= 1000 ? colors.primary : colors.borderStrong }
            ]}
            onPress={() => handleConvertSpecific(1000)}
            disabled={converting || tokens < 1000}
            activeOpacity={0.8}
          >
            <Text style={[styles.exchangeActionBtnText, { color: tokens >= 1000 ? '#FFFFFF' : colors.textMuted }]}>
              Exch. 1,000 Tokens (1 Coin)
            </Text>
          </TouchableOpacity>
        </View>

        {/* 3. Reward Tiers & Milestones Section */}
        <View style={styles.sectionWrap}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Reward Tiers & Milestones</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.milestonesScroll}
          >
            {MILESTONES.map((m) => (
              <View key={m.coins} style={[styles.milestoneCard, { backgroundColor: colors.card, borderColor: colors.orange }]}>
                <View style={[styles.milestoneIconWrap, { backgroundColor: colors.orangeTint }]}>
                  <FontAwesome5 name={m.icon as any} size={16} color={colors.orangeDark} />
                </View>
                <Text style={[styles.milestoneCoins, { color: colors.orangeDark }]}>
                  {m.coins} Coins ({m.tokens.toLocaleString()} Tokens)
                </Text>
                <Text style={[styles.milestoneText, { color: colors.textSecondary }]} numberOfLines={2}>
                  {m.reward}
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>

        {/* 4. Redeem Rewards Store Section */}
        <View style={styles.sectionWrap}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary, marginBottom: 12 }]}>Redeem Rewards Store</Text>
          <View style={styles.categoriesRow}>
            {CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  style={[
                    styles.catTab,
                    {
                      backgroundColor: isSelected ? colors.primary : colors.surface,
                      borderWidth: 1,
                      borderColor: isSelected ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => setSelectedCategory(cat)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.catTabText,
                      { color: isSelected ? '#FFFFFF' : colors.textSecondary },
                    ]}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* 5. Catalog Item Cards Grid */}
        <View style={styles.catalogGrid}>
          {filteredCatalog.map((item) => {
            const isCert = (item.category || '').toLowerCase() === 'certificate';
            const categoryTag = isCert
              ? 'CERTIFICATE'
              : (item.coin_cost === 30 ? 'BUNDLE' : 'TICKET');

            return (
              <View key={item.id} style={[styles.itemCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                {/* Top Graphic Visual Container */}
                <RewardCardGraphic cost={item.coin_cost} />

                {/* Metadata Row */}
                <View style={styles.itemMetaRow}>
                  <Text style={[styles.itemCategoryText, { color: colors.textMuted }]}>{categoryTag}</Text>
                  <View style={[styles.costBadge, { backgroundColor: colors.orangeTint }]}>
                    <FontAwesome5 name="coins" size={10} color={colors.orangeDark} style={{ marginRight: 4 }} />
                    <Text style={[styles.costText, { color: colors.orangeDark }]}>{item.coin_cost} Gold Coins</Text>
                  </View>
                </View>

                {/* Title & Description */}
                <Text style={[styles.itemTitle, { color: colors.textPrimary }]}>{item.title}</Text>
                <Text style={[styles.itemDesc, { color: colors.textSecondary }]}>{item.description}</Text>

                {/* Action Button matching screenshot View Certificate */}
                <TouchableOpacity
                  style={[styles.viewCertBtn, { backgroundColor: colors.primary }]}
                  activeOpacity={0.8}
                  onPress={() => handleActionItem(item)}
                >
                  <Text style={styles.viewCertBtnText}>View Certificate</Text>
                  <Ionicons name="document-text-outline" size={16} color="#FFFFFF" style={{ marginLeft: 6 }} />
                </TouchableOpacity>
              </View>
            );
          })}
        </View>

        {/* 6. Footer Note Banner */}
        <View style={[styles.noteBanner, { backgroundColor: colors.orangeTint, borderColor: colors.orange }]}>
          <Text style={[styles.noteTitle, { color: colors.orangeDark }]}>📍 REWARDS POLICY :</Text>
          <Text style={[styles.noteText, { color: colors.textSecondary }]}>
            FX Points, Task Tokens, and Gold Coins are earn-only, non-transferable, not convertible to cash, and redeemable for digital rewards only (such as verified FEEDX certificates and in-app recognition).
          </Text>
        </View>
      </ScrollView>

      {/* Redemption Confirmation Modal */}
      <Modal visible={!!selectedItem} transparent animationType="fade" onRequestClose={() => setSelectedItem(null)}>
        <View style={styles.overlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Confirm Reward Redemption</Text>
            {selectedItem && (
              <>
                <Text style={[styles.modalSub, { color: colors.textSecondary }]}>
                  Are you sure you want to redeem <Text style={{ fontFamily: FONT_FAMILY.bodyBold, color: colors.textPrimary }}>{selectedItem.title}</Text> for{' '}
                  <Text style={{ color: colors.primary, fontFamily: FONT_FAMILY.bodyBold }}>
                    {(selectedItem.coin_cost * 1000).toLocaleString()} Tokens ({selectedItem.coin_cost} Gold Coins)
                  </Text>?
                </Text>

                <View style={styles.modalRow}>
                  <TouchableOpacity
                    style={[styles.modalBtn, { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }]}
                    onPress={() => setSelectedItem(null)}
                  >
                    <Text style={{ color: colors.textPrimary, fontFamily: FONT_FAMILY.bodySemiBold }}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.modalBtn, { backgroundColor: colors.primary }]}
                    disabled={redeeming}
                    onPress={handleConfirmRedeem}
                  >
                    {redeeming ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={{ color: '#FFFFFF', fontFamily: FONT_FAMILY.bodySemiBold }}>Confirm Redeem</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* Transaction History Modal */}
      <Modal visible={showHistoryModal} transparent animationType="slide" onRequestClose={() => setShowHistoryModal(false)}>
        <View style={styles.overlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border, maxHeight: '80%' }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Transactions & Exchange Ledger</Text>
              <TouchableOpacity onPress={() => setShowHistoryModal(false)}>
                <Ionicons name="close" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {transactions.length === 0 ? (
                <Text style={{ color: colors.textMuted, textAlign: 'center', marginVertical: 20, fontFamily: FONT_FAMILY.body }}>No transaction history found.</Text>
              ) : (
                transactions.map((tx) => (
                  <View key={tx.id} style={[styles.txItem, { borderBottomColor: colors.border }]}>
                    <View style={{ flex: 1, marginRight: 10 }}>
                      <Text style={[styles.txDesc, { color: colors.textPrimary }]}>{tx.description}</Text>
                      <Text style={[styles.txDate, { color: colors.textMuted }]}>{new Date(tx.created_at).toLocaleDateString()}</Text>
                    </View>
                    <Text style={[styles.txAmount, { color: tx.amount > 0 ? colors.success : colors.orangeDark }]}>
                      {tx.amount > 0 ? `+${tx.amount}` : tx.amount} {tx.activity_type?.includes('token') ? 'Tokens' : 'Coins'}
                    </Text>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Official FEEDX Certificate Modal */}
      <CertificateModal
        visible={certModalVisible}
        onClose={() => setCertModalVisible(false)}
        certificateType={activeCertType}
        studentName={user?.full_name || 'Student'}
        certificateId={activeCertId}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E5EB',
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 17,
    color: '#111111',
    flex: 1,
    marginHorizontal: 12,
  },
  historyBtn: {
    padding: 4,
  },

  // 1. Dual Currency Wallet Card
  walletCard: {
    marginHorizontal: 16,
    marginTop: 14,
    marginBottom: 12,
    borderRadius: RADIUS.hero,
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E5EB',
  },
  walletHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  walletLabel: {
    fontFamily: FONT_FAMILY.heading,
    color: '#111111',
    fontSize: 15,
  },
  goldBadge: {
    backgroundColor: '#FFF1E2',
    borderWidth: 1,
    borderColor: '#FF8000',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  goldBadgeText: {
    fontFamily: FONT_FAMILY.bodyBold,
    color: '#A94300',
    fontSize: 11,
  },
  dualCurrencyRow: {
    flexDirection: 'row',
    gap: 12,
    marginVertical: 14,
  },
  tokenBox: {
    flex: 1,
    backgroundColor: '#EDF3FF',
    padding: 14,
    borderRadius: RADIUS.tile,
    borderWidth: 1,
    borderColor: '#DCE9FF',
  },
  currencyBoxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  tokenBoxTitle: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 11,
    color: '#0055FF',
    letterSpacing: 0.5,
  },
  currencyNumber: {
    fontFamily: FONT_FAMILY.display,
    color: '#111111',
    fontSize: 28,
    marginVertical: 2,
  },
  currencySubtext: {
    fontFamily: FONT_FAMILY.body,
    color: '#525866',
    fontSize: 10.5,
    marginTop: 2,
  },
  coinBox: {
    flex: 1,
    backgroundColor: '#FFF1E2',
    padding: 14,
    borderRadius: RADIUS.tile,
    borderWidth: 1,
    borderColor: '#FF8000',
  },
  coinBoxTitle: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 11,
    color: '#A94300',
    letterSpacing: 0.5,
  },
  coinSubtext: {
    fontFamily: FONT_FAMILY.bodyMedium,
    color: '#A94300',
    fontSize: 10.5,
    marginTop: 2,
  },

  // Progress Box
  progressBox: {
    backgroundColor: '#F5F6F8',
    borderRadius: RADIUS.tile,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E5EB',
  },
  progressHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressTitle: {
    fontFamily: FONT_FAMILY.subheading,
    fontSize: 13,
    color: '#111111',
  },
  progressPill: {
    backgroundColor: '#EDF3FF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  progressPillText: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 11,
    color: '#0055FF',
  },
  tokenProgressTrack: {
    height: 6,
    backgroundColor: '#E2E5EB',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 12,
  },
  tokenProgressFill: {
    height: '100%',
    backgroundColor: '#0055FF',
    borderRadius: 3,
  },
  statsThreeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  miniStatCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    padding: 8,
    borderRadius: 12,
    alignItems: 'center',
  },
  miniStatLabel: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 9,
    color: '#6B7280',
    letterSpacing: 0.5,
  },
  miniStatValueWhite: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 14,
    color: '#111111',
    marginTop: 2,
  },
  miniStatCardGold: {
    flex: 1,
    backgroundColor: '#FFF1E2',
    padding: 8,
    borderRadius: 12,
    alignItems: 'center',
  },
  miniStatLabelGold: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 9,
    color: '#A94300',
    letterSpacing: 0.5,
  },
  miniStatValueGold: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 14,
    color: '#A94300',
    marginTop: 2,
  },
  miniStatCardGreen: {
    flex: 1,
    backgroundColor: '#EDF3FF',
    padding: 8,
    borderRadius: 12,
    alignItems: 'center',
  },
  miniStatLabelGreen: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 9,
    color: '#0055FF',
    letterSpacing: 0.5,
  },
  miniStatValueGreen: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 14,
    color: '#0055FF',
    marginTop: 2,
  },
  progressFooterSubtext: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 11,
    color: '#525866',
    textAlign: 'center',
    lineHeight: 16,
    marginTop: 4,
  },

  // 2. Token to Coin Exchange Card
  exchangeCard: {
    marginHorizontal: 16,
    marginBottom: 16,
    padding: 16,
    borderRadius: RADIUS.card,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E5EB',
    gap: 10,
  },
  exchangeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  exchangeIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#FFF1E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  exchangeTitle: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 14,
    color: '#111111',
  },
  ratePill: {
    backgroundColor: '#EDF3FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  ratePillText: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 10,
    color: '#0055FF',
  },
  exchangeDesc: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 12,
    color: '#525866',
    lineHeight: 18,
  },
  exchangeActionBtn: {
    minHeight: 48,
    borderRadius: RADIUS.button,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  exchangeActionBtnText: {
    fontFamily: FONT_FAMILY.bodySemiBold,
    color: '#FFFFFF',
    fontSize: 14,
  },

  // 3. Reward Tiers & Milestones Section
  sectionWrap: {
    marginHorizontal: 16,
    marginTop: 8,
  },
  sectionTitle: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 16,
    color: '#111111',
  },
  milestonesScroll: {
    gap: 12,
    paddingVertical: 10,
  },
  milestoneCard: {
    width: 142,
    padding: 14,
    borderRadius: RADIUS.tile,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#FF8000',
  },
  milestoneIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFF1E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  milestoneCoins: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 11,
    color: '#A94300',
  },
  milestoneText: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 10.5,
    color: '#525866',
    marginTop: 4,
    lineHeight: 14,
  },

  // 4. Redeem Rewards Store Filter Tabs
  categoriesRow: {
    flexDirection: 'row',
    gap: 10,
  },
  catTab: {
    paddingHorizontal: 18,
    paddingVertical: 7,
    borderRadius: 999,
  },
  catTabText: {
    fontFamily: FONT_FAMILY.bodySemiBold,
    fontSize: 11,
    letterSpacing: 0.5,
  },

  // 5. Catalog Grid & Cards
  catalogGrid: {
    paddingHorizontal: 16,
    marginTop: 14,
    gap: 14,
  },
  itemCard: {
    padding: 14,
    borderRadius: RADIUS.card,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E5EB',
  },
  itemMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 6,
  },
  itemCategoryText: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 11,
    color: '#6B7280',
    letterSpacing: 0.5,
  },
  costBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF1E2',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  costText: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 11,
    color: '#A94300',
  },
  itemTitle: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 15,
    color: '#111111',
    marginTop: 4,
    marginBottom: 4,
  },
  itemDesc: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 12,
    color: '#525866',
    lineHeight: 17,
    marginBottom: 12,
  },
  viewCertBtn: {
    backgroundColor: '#0055FF',
    minHeight: 48,
    borderRadius: RADIUS.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewCertBtnText: {
    fontFamily: FONT_FAMILY.bodySemiBold,
    color: '#FFFFFF',
    fontSize: 14,
  },

  // Top Graphic Visual Box
  graphicBox: {
    height: 94,
    backgroundColor: '#EDF3FF',
    borderRadius: RADIUS.tile,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    overflow: 'hidden',
  },
  badgeLeftGraphic: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeCostText: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 11,
    color: '#111111',
    marginTop: 4,
  },
  certCardGraphic: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#FF8000',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 150,
  },
  certBrand: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 8,
    color: '#111111',
    letterSpacing: 1,
  },
  certTitleGraphic: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 9.5,
    color: '#A94300',
    letterSpacing: 0.5,
    marginVertical: 1,
  },
  certSubGraphic: {
    fontFamily: FONT_FAMILY.bodySemiBold,
    fontSize: 7.5,
    color: '#525866',
  },
  bundleGraphicBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  trophyGraphicBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  awardTextGraphic: {
    fontFamily: FONT_FAMILY.bodyBold,
    fontSize: 9.5,
    color: '#A94300',
    letterSpacing: 0.5,
  },
  awardSubGraphic: {
    fontFamily: FONT_FAMILY.bodySemiBold,
    fontSize: 7.5,
    color: '#525866',
    letterSpacing: 0.5,
  },

  // 6. Bottom Note Banner
  noteBanner: {
    marginHorizontal: 16,
    marginTop: 18,
    marginBottom: 24,
    padding: 16,
    borderRadius: RADIUS.card,
    backgroundColor: '#FFF1E2',
    borderWidth: 1.5,
    borderColor: '#FF8000',
  },
  noteTitle: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 13,
    color: '#A94300',
    marginBottom: 4,
  },
  noteText: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 12,
    color: '#525866',
    lineHeight: 18,
  },

  // Modals
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: RADIUS.sheet,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E5EB',
  },
  modalTitle: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 17,
    color: '#111111',
    marginBottom: 10,
  },
  modalSub: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 14,
    color: '#525866',
    marginBottom: 20,
    lineHeight: 20,
  },
  modalRow: {
    flexDirection: 'row',
    gap: 10,
  },
  modalBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: RADIUS.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E5EB',
  },
  txDesc: {
    fontFamily: FONT_FAMILY.bodySemiBold,
    fontSize: 13,
    color: '#111111',
  },
  txDate: {
    fontFamily: FONT_FAMILY.body,
    fontSize: 10,
    color: '#6B7280',
    marginTop: 2,
  },
  txAmount: {
    fontFamily: FONT_FAMILY.heading,
    fontSize: 14,
  },
});
