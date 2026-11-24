import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
  StatusBar,
  TextInput,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { Eye, EyeOff, MoreVertical, X } from 'lucide-react-native';
import Svg, { Defs, LinearGradient, Stop, Rect, Line } from 'react-native-svg';

interface PositionItem {
  id: string;
  symbol: string;
  side: 'LONG' | 'SHORT';
  size: string;
  entry: string;
  mark: string;
  tp: string;
  sl: string;
  pnl: string;
  isPositive: boolean;
  riskPercent: number;
  riskColor: string;
}

interface PendingItem {
  id: string;
  symbol: string;
  type: string;
  side: 'BUY' | 'SELL';
  price: string;
  mark: string;
  reduceOnly: string;
}

type PositionModalType =
  | 'close_position'
  | 'close_market'
  | 'close_limit'
  | 'share'
  | 'share_pnl'
  | 'tp_sl'
  | 'add_margin'
  | null;

const SHARE_LINES = Array.from({ length: 45 }, (_, i) => ({
  x1: -120 + i * 14,
  y1: 220,
  x2: 120 + i * 14,
  y2: -20,
}));

const INITIAL_POSITIONS: PositionItem[] = [
  {
    id: '1',
    symbol: 'BTCUSD',
    side: 'LONG',
    size: '0.020',
    entry: '81,950.00',
    mark: '82,774.35',
    tp: '85,000',
    sl: '80,500',
    pnl: '+$16.49',
    isPositive: true,
    riskPercent: 86,
    riskColor: '#10B981',
  },
  {
    id: '2',
    symbol: 'ETHUSD',
    side: 'SHORT',
    size: '0.50',
    entry: '2,510.40',
    mark: '2,492.33',
    tp: '—',
    sl: '2,560.00',
    pnl: '+$9.04',
    isPositive: true,
    riskPercent: 84,
    riskColor: '#10B981',
  },
  {
    id: '3',
    symbol: 'SOLUSD',
    side: 'LONG',
    size: '5.0',
    entry: '170.10',
    mark: '168.42',
    tp: '180.00',
    sl: 'no SL',
    pnl: '-$8.40',
    isPositive: false,
    riskPercent: 28,
    riskColor: '#F43F5E',
  },
];

const INITIAL_PENDING: PendingItem[] = [
  {
    id: '1',
    symbol: 'BTCUSD',
    type: 'LIMIT BUY 0.010',
    side: 'BUY',
    price: '81,500.00',
    mark: '82,774.35',
    reduceOnly: 'no',
  },
  {
    id: '2',
    symbol: 'XRPUSD',
    type: 'LIMIT SELL 500',
    side: 'SELL',
    price: '0.6000',
    mark: '0.5821',
    reduceOnly: 'no',
  },
];

export default function Portfolio({ navigation }: any) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = React.useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [activeTab, setActiveTab] = useState<'positions' | 'pending'>('positions');
  const [hideBalance, setHideBalance] = useState(false);
  const [positions, setPositions] = useState<PositionItem[]>(INITIAL_POSITIONS);
  const [pendingOrders, setPendingOrders] = useState<PendingItem[]>(INITIAL_PENDING);

  // Alerts visibility
  const [showLiqAlert, setShowLiqAlert] = useState(true);
  const [showSlAlert, setShowSlAlert] = useState(true);

  // Dropdown menus states (anchored via pageY coordinates)
  const [pnlMenuPos, setPnlMenuPos] = useState<{ y: number } | null>(null);
  const [activePositionMenu, setActivePositionMenu] = useState<{
    pos: PositionItem;
    y: number;
  } | null>(null);
  const [activeOrderMenu, setActiveOrderMenu] = useState<{
    order: PendingItem;
    y: number;
  } | null>(null);

  // Position-specific Action Modals (Screenshots 1-6)
  const [activePositionModal, setActivePositionModal] = useState<PositionModalType>(null);
  const [selectedPosition, setSelectedPosition] = useState<PositionItem | null>(null);
  const [closeSizePercent, setCloseSizePercent] = useState<'25%' | '50%' | '75%' | '100%'>('100%');
  const [limitPrice, setLimitPrice] = useState('82,774.35');
  const [tpPrice, setTpPrice] = useState('');
  const [slPrice, setSlPrice] = useState('');
  const [marginToAdd, setMarginToAdd] = useState('100');

  // Other Modals & Popups
  const [closeAllModalVisible, setCloseAllModalVisible] = useState(false);
  const [cancelOrderModalVisible, setCancelOrderModalVisible] = useState(false);
  const [selectedPendingOrder, setSelectedPendingOrder] = useState<PendingItem | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const openPositionModal = (type: PositionModalType, pos: PositionItem) => {
    setActivePositionMenu(null);
    setSelectedPosition(pos);
    setCloseSizePercent('100%');
    setLimitPrice(pos.mark || '82,774.35');
    setTpPrice(pos.tp !== '—' && pos.tp !== 'no SL' ? pos.tp : '85,000');
    setSlPrice(pos.sl !== 'no SL' ? pos.sl : '80,500');
    setMarginToAdd('100');
    setActivePositionModal(type);
  };

  const handleCopyLink = () => {
    setCopiedLink(true);
    setTimeout(() => {
      setCopiedLink(false);
      setActivePositionModal(null);
    }, 1200);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']} >
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        {...({ backgroundColor: colors.bg0 || '#0D0E10' } as any)}
      />

      {/* Screen Title */}
      <View style={styles.header} >
        <Text style={styles.screenTitle}>Positions</Text>
      </View >

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 24 + insets.bottom },
        ]}>

        {/* TODAY'S PNL CARD */}
        <View style={styles.pnlCard}>
          <View style={styles.pnlTopRow}>
            <TouchableOpacity
              style={styles.pnlLabelRow}
              activeOpacity={0.6}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
              onPress={() => setHideBalance(!hideBalance)}>
              <Text style={styles.pnlLabel}>TODAY'S PNL</Text>
              {hideBalance ? (
                <EyeOff size={15} color="#71747A" style={{ marginLeft: 6 }} />
              ) : (
                <Eye size={15} color="#71747A" style={{ marginLeft: 6 }} />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.moreBtn}
              activeOpacity={0.6}
              hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
              onPress={(evt) => {
                const y = evt.nativeEvent.pageY || 120;
                setPnlMenuPos({ y: y + 8 });
              }}>
              <MoreVertical size={20} color={isDark ? '#A2A6B0' : '#71747A'} />
            </TouchableOpacity>
          </View>

          <View style={styles.pnlValueRow}>
            <Text style={styles.pnlValue}>{hideBalance ? '••••••' : '+$19.85'}</Text>
            {!hideBalance && <Text style={styles.pnlPercent}>+0.47%</Text>}
          </View>
        </View>

        {/* ALERT 1: Liquidation Warning */}
        {showLiqAlert && (
          <View style={styles.liqAlertCard}>
            <Text style={styles.liqAlertText}>
              <Text style={styles.liqAlertBold}>SOLUSD</Text> is 3.3% from liquidation
            </Text>
            <TouchableOpacity
              style={styles.alertActionBtn}
              activeOpacity={0.75}
              onPress={() => {
                const sol = positions.find((p) => p.symbol.startsWith('SOL')) || positions[0];
                if (sol) openPositionModal('add_margin', sol);
              }}>
              <Text style={styles.alertActionBtnText}>Add margin</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.alertCloseBtn}
              activeOpacity={0.6}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
              onPress={() => setShowLiqAlert(false)}>
              <X size={16} color={isDark ? '#A2A6B0' : '#71747A'} />
            </TouchableOpacity>
          </View>
        )}

        {/* ALERT 2: No Stop-loss Warning */}
        {showSlAlert && (
          <View style={styles.slAlertCard}>
            <Text style={styles.slAlertText}>
              <Text style={styles.slAlertBold}>SOLUSD</Text> has no stop-loss
            </Text>
            <TouchableOpacity
              style={styles.alertActionBtn}
              activeOpacity={0.75}
              onPress={() => {
                const sol = positions.find((p) => p.symbol.startsWith('SOL')) || positions[0];
                if (sol) openPositionModal('tp_sl', sol);
              }}>
              <Text style={styles.alertActionBtnText}>Add SL</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.alertCloseBtn}
              activeOpacity={0.6}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
              onPress={() => setShowSlAlert(false)}>
              <X size={16} color={isDark ? '#A2A6B0' : '#71747A'} />
            </TouchableOpacity>
          </View>
        )}

        {/* SEGMENTED TABS: Positions (3) | Pending (2) */}
        <View style={styles.segmentContainer}>
          <TouchableOpacity
            style={[
              styles.segmentTab,
              activeTab === 'positions' && styles.segmentTabActive,
            ]}
            activeOpacity={0.8}
            onPress={() => setActiveTab('positions')}>
            <Text
              style={[
                styles.segmentTabText,
                activeTab === 'positions' && styles.segmentTabTextActive,
              ]}>
              Positions
            </Text>
            <View
              style={[
                styles.badgePill,
                activeTab === 'positions' && styles.badgePillActive,
              ]}>
              <Text
                style={[
                  styles.badgeText,
                  activeTab === 'positions' && styles.badgeTextActive,
                ]}>
                {positions.length}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.segmentTab,
              activeTab === 'pending' && styles.segmentTabActive,
            ]}
            activeOpacity={0.8}
            onPress={() => setActiveTab('pending')}>
            <Text
              style={[
                styles.segmentTabText,
                activeTab === 'pending' && styles.segmentTabTextActive,
              ]}>
              Pending
            </Text>
            <View
              style={[
                styles.badgePill,
                activeTab === 'pending' && styles.badgePillActive,
              ]}>
              <Text
                style={[
                  styles.badgeText,
                  activeTab === 'pending' && styles.badgeTextActive,
                ]}>
                {pendingOrders.length}
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* POSITIONS LIST */}
        {activeTab === 'positions' && (
          <View style={styles.itemsList}>
            {positions.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>No open positions</Text>
              </View>
            ) : (
              positions.map((pos) => (
                <View key={pos.id} style={styles.card}>
                  <View style={styles.itemHeader}>
                    <View style={styles.itemHeaderLeft}>
                      <Text style={styles.itemSymbol}>{pos.symbol}</Text>
                      <View
                        style={[
                          styles.posSideBadge,
                          pos.side === 'LONG' ? styles.longBadge : styles.shortBadge,
                        ]}>
                        <Text
                          style={[
                            styles.posSideBadgeText,
                            pos.side === 'LONG'
                              ? styles.longBadgeText
                              : styles.shortBadgeText,
                          ]}>
                          {pos.side} {pos.size}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.itemHeaderRight}>
                      <Text
                        style={[
                          styles.itemPnl,
                          { color: pos.isPositive ? '#10B981' : '#F43F5E' },
                        ]}>
                        {pos.pnl}
                      </Text>
                      <TouchableOpacity
                        style={styles.itemMoreBtn}
                        activeOpacity={0.6}
                        hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                        onPress={(evt) => {
                          const y = evt.nativeEvent.pageY || 240;
                          setActivePositionMenu({ pos, y: y + 8 });
                        }}>
                        <MoreVertical size={20} color={isDark ? '#A2A6B0' : '#71747A'} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <Text style={styles.itemPriceRow}>
                    Entry {pos.entry} → {pos.mark}
                  </Text>

                  <View style={styles.itemBottomRow}>
                    <Text style={styles.itemTpSl}>
                      TP {pos.tp} · SL {pos.sl}
                    </Text>

                    <View style={styles.riskBarWrapper}>
                      <View style={styles.riskTrack}>
                        <View
                          style={[
                            styles.riskFill,
                            {
                              width: `${pos.riskPercent}%`,
                              backgroundColor: pos.riskColor,
                            },
                          ]}
                        />
                      </View>
                      <Text style={[styles.riskText, { color: pos.riskColor }]}>
                        {pos.riskPercent} %
                      </Text>
                    </View>
                  </View>
                </View>
              ))
            )}
          </View>
        )}

        {/* PENDING ORDERS LIST */}
        {activeTab === 'pending' && (
          <View style={styles.itemsList}>
            {pendingOrders.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>No pending orders</Text>
              </View>
            ) : (
              pendingOrders.map((order) => (
                <View key={order.id} style={styles.card}>
                  <View style={styles.itemHeader}>
                    <View style={styles.itemHeaderLeft}>
                      <Text style={styles.itemSymbol}>{order.symbol}</Text>
                      <View
                        style={[
                          styles.posSideBadge,
                          order.side === 'BUY' ? styles.longBadge : styles.shortBadge,
                        ]}>
                        <Text
                          style={[
                            styles.posSideBadgeText,
                            order.side === 'BUY'
                              ? styles.longBadgeText
                              : styles.shortBadgeText,
                          ]}>
                          {order.type}
                        </Text>
                      </View>
                    </View>

                    <TouchableOpacity
                      style={styles.itemMoreBtn}
                      activeOpacity={0.6}
                      hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                      onPress={(evt) => {
                        const y = evt.nativeEvent.pageY || 240;
                        setActiveOrderMenu({ order, y: y + 8 });
                      }}>
                      <MoreVertical size={20} color={isDark ? '#A2A6B0' : '#71747A'} />
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.itemPriceRow}>
                    Price {order.price} · mark {order.mark}
                  </Text>

                  <Text style={styles.itemTpSl}>Reduce only: {order.reduceOnly}</Text>
                </View>
              ))
            )}
          </View>
        )}

        {/* BOTTOM SUMMARY FOOTER */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryCol}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Wallet</Text>
              <Text style={styles.summaryValue}>₹3,52,860</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Margin used</Text>
              <Text style={styles.summaryValue}>₹27,640</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Margin ratio</Text>
              <Text style={styles.summaryValue}>7.8%</Text>
            </View>
          </View>

          <View style={styles.summaryCol}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Unreal. PnL</Text>
              <Text style={[styles.summaryValue, { color: '#10B981', fontWeight: '700' }]}>
                +₹1,410
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Available</Text>
              <Text style={styles.summaryValue}>₹3,26,630</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>If all SLs hit</Text>
              <Text style={[styles.summaryValue, { color: '#F43F5E', fontWeight: '700' }]}>
                -₹4,120
              </Text>
            </View>
          </View>
        </View>

      </ScrollView>

      {/* ======================================================== */}
      {/* 1. ANCHORED TODAY'S PNL DROPDOWN MODAL                   */}
      {/* ======================================================== */}
      <Modal
        transparent
        visible={!!pnlMenuPos}
        animationType="none"
        onRequestClose={() => setPnlMenuPos(null)}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={() => setPnlMenuPos(null)}>
          {pnlMenuPos && (
            <View
              style={[
                styles.anchoredPnlMenu,
                { top: Math.min(pnlMenuPos.y, 450), right: 20 },
              ]}>
              <TouchableOpacity
                style={styles.menuItem}
                activeOpacity={0.75}
                onPress={() => {
                  setPnlMenuPos(null);
                  setCloseAllModalVisible(true);
                }}>
                <Text style={styles.menuItemTextRed}>Close all</Text>
              </TouchableOpacity>
              <View style={styles.menuItemDivider} />
              <TouchableOpacity
                style={styles.menuItem}
                activeOpacity={0.75}
                onPress={() => {
                  setPnlMenuPos(null);
                  openPositionModal('share_pnl', positions[0]);
                }}>
                <Text style={styles.menuItemTextWhite}>Share</Text>
              </TouchableOpacity>
            </View>
          )}
        </TouchableOpacity>
      </Modal>

      {/* ======================================================== */}
      {/* 2. ANCHORED POSITION DROPDOWN MODAL (6 Actions)          */}
      {/* ======================================================== */}
      <Modal
        transparent
        visible={!!activePositionMenu}
        animationType="none"
        onRequestClose={() => setActivePositionMenu(null)}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={() => setActivePositionMenu(null)}>
          {activePositionMenu && (
            <View
              style={[
                styles.anchoredPositionMenu,
                { top: Math.min(activePositionMenu.y, 420), right: 20 },
              ]}>
              <TouchableOpacity
                style={styles.menuItem}
                activeOpacity={0.75}
                onPress={() => openPositionModal('close_position', activePositionMenu.pos)}>
                <Text style={styles.menuItemTextRed}>Close position</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.menuItem}
                activeOpacity={0.75}
                onPress={() => openPositionModal('close_market', activePositionMenu.pos)}>
                <Text style={styles.menuItemTextWhite}>Close at market</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.menuItem}
                activeOpacity={0.75}
                onPress={() => openPositionModal('close_limit', activePositionMenu.pos)}>
                <Text style={styles.menuItemTextWhite}>Close at limit</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.menuItem}
                activeOpacity={0.75}
                onPress={() => openPositionModal('share', activePositionMenu.pos)}>
                <Text style={styles.menuItemTextWhite}>Share</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.menuItem}
                activeOpacity={0.75}
                onPress={() => openPositionModal('tp_sl', activePositionMenu.pos)}>
                <Text style={styles.menuItemTextWhite}>TP / SL</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.menuItem}
                activeOpacity={0.75}
                onPress={() => openPositionModal('add_margin', activePositionMenu.pos)}>
                <Text style={styles.menuItemTextWhite}>Add margin</Text>
              </TouchableOpacity>
            </View>
          )}
        </TouchableOpacity>
      </Modal>

      {/* ======================================================== */}
      {/* 3. ANCHORED PENDING ORDER DROPDOWN MODAL (Cancel order)  */}
      {/* ======================================================== */}
      <Modal
        transparent
        visible={!!activeOrderMenu}
        animationType="none"
        onRequestClose={() => setActiveOrderMenu(null)}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={() => setActiveOrderMenu(null)}>
          {activeOrderMenu && (
            <View
              style={[
                styles.anchoredOrderMenu,
                { top: Math.min(activeOrderMenu.y, 450), right: 20 },
              ]}>
              <TouchableOpacity
                style={styles.menuItem}
                activeOpacity={0.75}
                onPress={() => {
                  const targetOrder = activeOrderMenu.order;
                  setActiveOrderMenu(null);
                  setSelectedPendingOrder(targetOrder);
                  setCancelOrderModalVisible(true);
                }}>
                <Text style={styles.menuItemTextRed}>Cancel order</Text>
              </TouchableOpacity>
            </View>
          )}
        </TouchableOpacity>
      </Modal>

      {/* ======================================================== */}
      {/* 4. 6 POSITION ACTION BOTTOM SHEETS (Screenshots 1 - 6)    */}
      {/* ======================================================== */}
      <Modal
        transparent
        visible={!!activePositionModal}
        animationType="slide"
        onRequestClose={() => setActivePositionModal(null)}>
        <View style={styles.bottomSheetBackdrop}>
          <TouchableOpacity
            style={styles.backdropTouchArea}
            activeOpacity={1}
            onPress={() => setActivePositionModal(null)}
          />
          <View
            style={[
              styles.bottomSheetContainer,
              { paddingBottom: Math.max(insets.bottom, 16) + 12 },
            ]}>
            {/* Grab Handle */}
            <View style={styles.sheetHandle} />

            {/* Header */}
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>
                {activePositionModal === 'close_position' && 'Close position'}
                {activePositionModal === 'close_market' && 'Close at market'}
                {activePositionModal === 'close_limit' && 'Close at limit'}
                {activePositionModal === 'share' && 'Share'}
                {activePositionModal === 'share_pnl' && 'Share PnL'}
                {activePositionModal === 'tp_sl' && 'TP / SL'}
                {activePositionModal === 'add_margin' && 'Add margin'}
              </Text>
              <TouchableOpacity
                onPress={() => setActivePositionModal(null)}
                activeOpacity={0.6}
                hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                style={styles.sheetCloseBtn}>
                <X size={22} color={isDark ? '#A2A6B0' : '#71747A'} />
              </TouchableOpacity>
            </View>

            {/* Subtitle */}
            <Text style={styles.sheetSubtitle}>
              {activePositionModal === 'close_position' &&
                'Closes the whole position immediately at the current market price.'}
              {activePositionModal === 'close_market' &&
                'Close all or part of the position instantly at the current market price.'}
              {activePositionModal === 'close_limit' &&
                'Set a price to exit at. The order waits in Open orders until the market reaches it.'}
              {activePositionModal === 'share' &&
                'Share your position result. Your account details are never included.'}
              {activePositionModal === 'share_pnl' &&
                'Share your result for today. Account details are never included.'}
              {activePositionModal === 'tp_sl' &&
                'Attach automatic exits. They trigger on their own when price touches the level.'}
              {activePositionModal === 'add_margin' &&
                'Add collateral to this position to move its liquidation price further away.'}
            </Text>

            {/* Common Position Info Box (Seen in all 6 screenshots!) */}
            {activePositionModal !== 'share_pnl' && (
              <View style={styles.sheetPosInfoBox}>
                <View style={styles.sheetPosInfoCol}>
                  <Text style={styles.sheetPosInfoLabel}>Position</Text>
                  <Text style={[styles.sheetPosInfoValue, { color: '#10B981' }]}>
                    {selectedPosition?.side === 'LONG' ? 'Long' : 'Short'}{' '}
                    {selectedPosition?.size}{' '}
                    {selectedPosition?.symbol.slice(0, 3)}
                  </Text>
                </View>
                <View style={styles.sheetPosInfoCol}>
                  <Text style={styles.sheetPosInfoLabel}>Entry</Text>
                  <Text style={styles.sheetPosInfoValue}>{selectedPosition?.entry}</Text>
                </View>
                <View style={styles.sheetPosInfoCol}>
                  <Text style={styles.sheetPosInfoLabel}>Mark</Text>
                  <Text style={styles.sheetPosInfoValue}>{selectedPosition?.mark}</Text>
                </View>
              </View>
            )}

            {/* 1. Close position Content */}
            {activePositionModal === 'close_position' && (
              <>
                <Text style={styles.sheetSubDescription}>
                  Estimated PnL {selectedPosition?.pnl} · taker fee 0.05%. This cannot be undone.
                </Text>
                <View style={styles.sheetButtonsRow}>
                  <TouchableOpacity
                    style={styles.sheetCancelBtn}
                    activeOpacity={0.8}
                    onPress={() => setActivePositionModal(null)}>
                    <Text style={styles.sheetCancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.sheetDestructiveBtn}
                    activeOpacity={0.8}
                    onPress={() => {
                      if (selectedPosition) {
                        setPositions((prev) =>
                          prev.filter((p) => p.id !== selectedPosition.id)
                        );
                      }
                      setActivePositionModal(null);
                    }}>
                    <Text style={styles.sheetDestructiveBtnText}>
                      Close {selectedPosition?.size} {selectedPosition?.symbol.slice(0, 3)}
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}

            {/* 2. Close at market Content */}
            {activePositionModal === 'close_market' && (
              <>
                <Text style={styles.sheetFieldLabel}>Close size</Text>
                <View style={styles.sizePillsRow}>
                  {(['25%', '50%', '75%', '100%'] as const).map((size) => {
                    const isSelected = closeSizePercent === size;
                    return (
                      <TouchableOpacity
                        key={size}
                        style={[styles.sizePill, isSelected && styles.sizePillActive]}
                        activeOpacity={0.8}
                        onPress={() => setCloseSizePercent(size)}>
                        <Text
                          style={[
                            styles.sizePillText,
                            isSelected && styles.sizePillTextActive,
                          ]}>
                          {size}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <Text style={styles.sheetSubDescription}>
                  You will close {selectedPosition?.size} {selectedPosition?.symbol.slice(0, 3)} at about{' '}
                  {selectedPosition?.mark}. Est. PnL {selectedPosition?.pnl}.
                </Text>
                <View style={styles.sheetButtonsRow}>
                  <TouchableOpacity
                    style={styles.sheetCancelBtn}
                    activeOpacity={0.8}
                    onPress={() => setActivePositionModal(null)}>
                    <Text style={styles.sheetCancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.shareCopyBtn}
                    activeOpacity={0.8}
                    onPress={() => {
                      if (selectedPosition) {
                        setPositions((prev) =>
                          prev.filter((p) => p.id !== selectedPosition.id)
                        );
                      }
                      setActivePositionModal(null);
                    }}>
                    <Text style={styles.shareCopyBtnText}>
                      Close {closeSizePercent} at market
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}

            {/* 3. Close at limit Content */}
            {activePositionModal === 'close_limit' && (
              <>
                <Text style={styles.sheetFieldLabel}>Close size</Text>
                <View style={styles.sizePillsRow}>
                  {(['25%', '50%', '75%', '100%'] as const).map((size) => {
                    const isSelected = closeSizePercent === size;
                    return (
                      <TouchableOpacity
                        key={size}
                        style={[styles.sizePill, isSelected && styles.sizePillActive]}
                        activeOpacity={0.8}
                        onPress={() => setCloseSizePercent(size)}>
                        <Text
                          style={[
                            styles.sizePillText,
                            isSelected && styles.sizePillTextActive,
                          ]}>
                          {size}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <View style={styles.sheetInputRow}>
                  <Text style={styles.sheetInputLabel}>Limit price</Text>
                  <View style={styles.sheetInputRight}>
                    <TextInput
                      style={styles.sheetTextInput}
                      value={limitPrice}
                      onChangeText={setLimitPrice}
                      keyboardType="numeric"
                      placeholderTextColor="#71747A"
                    />
                    <Text style={styles.sheetCurrencyText}>USD</Text>
                  </View>
                </View>
                <Text style={styles.sheetSubDescription}>
                  Reduce-only: it can only shrink this position, never open or grow one. Closing{' '}
                  {selectedPosition?.size} {selectedPosition?.symbol.slice(0, 3)}.
                </Text>
                <View style={styles.sheetButtonsRow}>
                  <TouchableOpacity
                    style={styles.sheetCancelBtn}
                    activeOpacity={0.8}
                    onPress={() => setActivePositionModal(null)}>
                    <Text style={styles.sheetCancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.shareCopyBtn}
                    activeOpacity={0.8}
                    onPress={() => {
                      if (selectedPosition) {
                        setPendingOrders((prev) => [
                          {
                            id: Date.now().toString(),
                            symbol: selectedPosition.symbol,
                            type: `LIMIT SELL ${selectedPosition.size}`,
                            side: 'SELL',
                            price: limitPrice,
                            mark: selectedPosition.mark,
                            reduceOnly: 'yes',
                          },
                          ...prev,
                        ]);
                      }
                      setActivePositionModal(null);
                    }}>
                    <Text style={styles.shareCopyBtnText}>Place limit exit</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}

            {/* 4. Share position Content & Share PnL Content */}
            {(activePositionModal === 'share' || activePositionModal === 'share_pnl') && (
              <>
                <View style={styles.shareGradientCard}>
                  <Svg
                    width="100%"
                    height="100%"
                    style={StyleSheet.absoluteFill}
                    pointerEvents="none">
                    <Defs>
                      <LinearGradient id="posShareGrad" x1="0" y1="0" x2="1" y2="1">
                        <Stop offset="0" stopColor="#3069FE" stopOpacity="1" />
                        <Stop offset="0.45" stopColor="#255BF0" stopOpacity="1" />
                        <Stop offset="1" stopColor="#1B42D8" stopOpacity="1" />
                      </LinearGradient>
                    </Defs>
                    <Rect width="100%" height="500" rx={14} fill="url(#posShareGrad)" />
                    {SHARE_LINES.map((line, idx) => (
                      <Line
                        key={idx}
                        x1={line.x1}
                        y1={line.y1}
                        x2={line.x2}
                        y2={line.y2}
                        stroke="rgba(255, 255, 255, 0.12)"
                        strokeWidth={1.2}
                      />
                    ))}
                  </Svg>

                  <View style={styles.shareContent}>
                    <Text style={styles.shareCardHeader}>
                      {activePositionModal === 'share_pnl'
                        ? "Today's PnL · All positions"
                        : `${selectedPosition?.symbol} · Long ${selectedPosition?.size} ${selectedPosition?.symbol.slice(0, 3)}`}
                    </Text>
                    <Text style={styles.shareCardBigPercent}>
                      {activePositionModal === 'share_pnl' ? '+0.47%' : '+10.06%'}
                    </Text>
                    <Text style={styles.shareCardFooter}>
                      {activePositionModal === 'share_pnl'
                        ? '+$19.85 today · 3 positions'
                        : `PnL ${selectedPosition?.pnl} · Entry ${selectedPosition?.entry} · Mark ${selectedPosition?.mark}`}
                    </Text>
                  </View>
                </View>
                <Text style={styles.shareNoteText}>
                  {activePositionModal === 'share_pnl'
                    ? 'Balance and position sizes are hidden.'
                    : 'Entry and mark prices are shown; size is hidden.'}
                </Text>
                <View style={styles.sheetButtonsRow}>
                  <TouchableOpacity
                    style={styles.sheetCancelBtn}
                    activeOpacity={0.8}
                    onPress={() => setActivePositionModal(null)}>
                    <Text style={styles.sheetCancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.shareCopyBtn}
                    activeOpacity={0.8}
                    onPress={handleCopyLink}>
                    <Text style={styles.shareCopyBtnText}>
                      {copiedLink ? 'Copied!' : 'Copy link'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}

            {/* 5. TP / SL Content */}
            {activePositionModal === 'tp_sl' && (
              <>
                <View style={styles.sheetInputRow}>
                  <Text style={styles.sheetInputLabel}>Take profit</Text>
                  <View style={styles.sheetInputRight}>
                    <TextInput
                      style={styles.sheetTextInput}
                      value={tpPrice}
                      onChangeText={setTpPrice}
                      keyboardType="numeric"
                      placeholder="Take profit"
                      placeholderTextColor="#71747A"
                    />
                    <Text style={styles.sheetCurrencyText}>USD</Text>
                  </View>
                </View>
                <View style={styles.sheetInputRow}>
                  <Text style={styles.sheetInputLabel}>Stop loss</Text>
                  <View style={styles.sheetInputRight}>
                    <TextInput
                      style={styles.sheetTextInput}
                      value={slPrice}
                      onChangeText={setSlPrice}
                      keyboardType="numeric"
                      placeholder="Stop loss"
                      placeholderTextColor="#71747A"
                    />
                    <Text style={styles.sheetCurrencyText}>USD</Text>
                  </View>
                </View>
                <Text style={styles.sheetSubDescription}>
                  Take-profit and stop-loss close the position at market once triggered.
                </Text>
                <View style={styles.sheetButtonsRow}>
                  <TouchableOpacity
                    style={styles.sheetCancelBtn}
                    activeOpacity={0.8}
                    onPress={() => setActivePositionModal(null)}>
                    <Text style={styles.sheetCancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.shareCopyBtn}
                    activeOpacity={0.8}
                    onPress={() => {
                      if (selectedPosition) {
                        setPositions((prev) =>
                          prev.map((p) =>
                            p.id === selectedPosition.id
                              ? { ...p, tp: tpPrice, sl: slPrice }
                              : p
                          )
                        );
                      }
                      setActivePositionModal(null);
                    }}>
                    <Text style={styles.shareCopyBtnText}>Save TP / SL</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}

            {/* 6. Add margin Content */}
            {activePositionModal === 'add_margin' && (
              <>
                <View style={styles.sheetInputRow}>
                  <Text style={styles.sheetInputLabel}>Margin to add</Text>
                  <View style={styles.sheetInputRight}>
                    <TextInput
                      style={styles.sheetTextInput}
                      value={marginToAdd}
                      onChangeText={setMarginToAdd}
                      keyboardType="numeric"
                      placeholderTextColor="#71747A"
                    />
                    <Text style={styles.sheetCurrencyText}>USD</Text>
                  </View>
                </View>
                <Text style={styles.sheetSubDescription}>
                  New liquidation price about 72,914.75 (from 74,164.75).
                </Text>
                <View style={styles.sheetButtonsRow}>
                  <TouchableOpacity
                    style={styles.sheetCancelBtn}
                    activeOpacity={0.8}
                    onPress={() => setActivePositionModal(null)}>
                    <Text style={styles.sheetCancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.shareCopyBtn}
                    activeOpacity={0.8}
                    onPress={() => setActivePositionModal(null)}>
                    <Text style={styles.shareCopyBtnText}>
                      Add ${Number(marginToAdd || 0).toFixed(2)} margin
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}

          </View>
        </View>
      </Modal>

      {/* ======================================================== */}
      {/* 5. CANCEL ORDER CONFIRMATION MODAL (Screenshot 1 Match)  */}
      {/* ======================================================== */}
      <Modal
        transparent
        visible={cancelOrderModalVisible}
        animationType="slide"
        onRequestClose={() => setCancelOrderModalVisible(false)}>
        <View style={styles.bottomSheetBackdrop}>
          <TouchableOpacity
            style={styles.backdropTouchArea}
            activeOpacity={1}
            onPress={() => setCancelOrderModalVisible(false)}
          />
          <View
            style={[
              styles.bottomSheetContainer,
              { paddingBottom: Math.max(insets.bottom, 16) + 12 },
            ]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Cancel order</Text>
              <TouchableOpacity
                onPress={() => setCancelOrderModalVisible(false)}
                activeOpacity={0.6}
                hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                style={styles.sheetCloseBtn}>
                <X size={22} color={isDark ? '#A2A6B0' : '#71747A'} />
              </TouchableOpacity>
            </View>

            <Text style={styles.sheetDescription}>
              The pending order will be removed from the book.
            </Text>
            {selectedPendingOrder && (
              <Text style={styles.sheetSubDescription}>
                {selectedPendingOrder.symbol} · Price {selectedPendingOrder.price} · mark{' '}
                {selectedPendingOrder.mark}
              </Text>
            )}

            <View style={styles.sheetButtonsRow}>
              <TouchableOpacity
                style={styles.sheetCancelBtn}
                activeOpacity={0.8}
                onPress={() => setCancelOrderModalVisible(false)}>
                <Text style={styles.sheetCancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.sheetDestructiveBtn}
                activeOpacity={0.8}
                onPress={() => {
                  if (selectedPendingOrder) {
                    setPendingOrders((prev) =>
                      prev.filter((o) => o.id !== selectedPendingOrder.id)
                    );
                  }
                  setCancelOrderModalVisible(false);
                }}>
                <Text style={styles.sheetDestructiveBtnText}>Cancel order</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ======================================================== */}
      {/* 6. CLOSE ALL POSITIONS CONFIRMATION MODAL                */}
      {/* ======================================================== */}
      <Modal
        transparent
        visible={closeAllModalVisible}
        animationType="slide"
        onRequestClose={() => setCloseAllModalVisible(false)}>
        <View style={styles.bottomSheetBackdrop}>
          <TouchableOpacity
            style={styles.backdropTouchArea}
            activeOpacity={1}
            onPress={() => setCloseAllModalVisible(false)}
          />
          <View
            style={[
              styles.bottomSheetContainer,
              { paddingBottom: Math.max(insets.bottom, 16) + 12 },
            ]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Close all positions</Text>
              <TouchableOpacity
                onPress={() => setCloseAllModalVisible(false)}
                activeOpacity={0.6}
                hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                style={styles.sheetCloseBtn}>
                <X size={22} color={isDark ? '#A2A6B0' : '#71747A'} />
              </TouchableOpacity>
            </View>

            <Text style={styles.sheetDescription}>
              Closes {positions.length} open positions ({positions.map((p) => p.symbol).join(', ')}) at the current market price.
            </Text>
            <Text style={styles.sheetSubDescription}>
              Estimated net PnL +$19.85 · taker fees about $1.40. This cannot be undone.
            </Text>

            <View style={styles.sheetButtonsRow}>
              <TouchableOpacity
                style={styles.sheetCancelBtn}
                activeOpacity={0.8}
                onPress={() => setCloseAllModalVisible(false)}>
                <Text style={styles.sheetCancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.sheetDestructiveBtn}
                activeOpacity={0.8}
                onPress={() => {
                  setPositions([]);
                  setCloseAllModalVisible(false);
                }}>
                <Text style={styles.sheetDestructiveBtnText}>
                  Close all ({positions.length})
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

    </SafeAreaView >
  );
}

const createStyles = (colors: any, isDark: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.bg0 || (isDark ? '#0D0E10' : '#FFFFFF'),
    },
    header: {
      paddingHorizontal: 16,
      paddingTop: 10,
      paddingBottom: 12,
    },
    screenTitle: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 22,
      fontWeight: '800',
      letterSpacing: -0.5,
    },
    scrollContent: {
      paddingHorizontal: 16,
    },

    // TODAY'S PNL CARD
    pnlCard: {
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderRadius: 14,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.08)',
      padding: 16,
      marginBottom: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.03,
      shadowRadius: 4,
      elevation: isDark ? 0 : 1,
    },
    pnlTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },
    pnlLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    pnlLabel: {
      color: colors.text3 || '#71747A',
      fontSize: 11.5,
      fontWeight: '700',
      letterSpacing: 0.6,
      textTransform: 'uppercase',
    },
    moreBtn: {
      width: 40,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: -6,
    },
    pnlValueRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      marginTop: 2,
    },
    pnlValue: {
      color: colors.pos || '#00BD84',
      fontSize: 32,
      fontWeight: '800',
      letterSpacing: -0.5,
      fontVariant: ['tabular-nums'],
    },
    pnlPercent: {
      color: colors.pos || '#00BD84',
      fontSize: 14,
      fontWeight: '700',
      marginLeft: 8,
      marginBottom: 2,
      fontVariant: ['tabular-nums'],
    },

    // ANCHORED DROPDOWN MENUS (Fixed overlay)
    anchoredPnlMenu: {
      position: 'absolute',
      width: 140,
      backgroundColor: isDark ? '#1E2026' : '#FFFFFF',
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.08)',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.45 : 0.12,
      shadowRadius: 12,
      elevation: 14,
      overflow: 'hidden',
      paddingVertical: 4,
    },
    anchoredOrderMenu: {
      position: 'absolute',
      width: 140,
      backgroundColor: isDark ? '#1E2026' : '#FFFFFF',
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.08)',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.45 : 0.12,
      shadowRadius: 12,
      elevation: 14,
      overflow: 'hidden',
      paddingVertical: 4,
    },
    anchoredPositionMenu: {
      position: 'absolute',
      width: 160,
      backgroundColor: isDark ? '#1E2026' : '#FFFFFF',
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(22, 23, 27, 0.08)',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.45 : 0.12,
      shadowRadius: 12,
      elevation: 14,
      overflow: 'hidden',
      paddingVertical: 4,
    },
    menuItem: {
      paddingVertical: 10,
      paddingHorizontal: 14,
    },
    menuItemTextRed: {
      color: '#F43F5E',
      fontSize: 13,
      fontWeight: '600',
    },
    menuItemTextWhite: {
      color: isDark ? '#FFFFFF' : '#16171B',
      fontSize: 13,
      fontWeight: '500',
    },
    menuItemDivider: {
      height: 1,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.06)',
    },

    // ALERTS
    liqAlertCard: {
      backgroundColor: isDark ? 'rgba(242, 85, 90, 0.14)' : 'rgba(242, 85, 90, 0.10)',
      borderWidth: isDark ? 1 : 0,
      borderColor: isDark ? 'rgba(242, 85, 90, 0.25)' : 'transparent',
      borderRadius: 12,
      paddingVertical: 8,
      paddingHorizontal: 12,
      marginBottom: 8,
      flexDirection: 'row',
      alignItems: 'center',
    },
    liqAlertText: {
      flex: 1,
      color: isDark ? '#F2F3F5' : '#16171B',
      fontSize: 12.5,
      fontWeight: '500',
      marginRight: 8,
    },
    liqAlertBold: {
      color: colors.neg || '#F24E53',
      fontWeight: '700',
    },
    slAlertCard: {
      backgroundColor: isDark ? 'rgba(245, 196, 81, 0.14)' : 'rgba(245, 196, 81, 0.14)',
      borderWidth: isDark ? 1 : 0,
      borderColor: isDark ? 'rgba(245, 196, 81, 0.25)' : 'transparent',
      borderRadius: 12,
      paddingVertical: 8,
      paddingHorizontal: 12,
      marginBottom: 12,
      flexDirection: 'row',
      alignItems: 'center',
    },
    slAlertText: {
      flex: 1,
      color: isDark ? '#F2F3F5' : '#16171B',
      fontSize: 12.5,
      fontWeight: '500',
      marginRight: 8,
    },
    slAlertBold: {
      color: isDark ? '#FBBF24' : '#D97706',
      fontWeight: '700',
    },
    alertActionBtn: {
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(22, 23, 27, 0.14)',
      borderRadius: 7,
      height: 28,
      paddingHorizontal: 12,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.05,
      shadowRadius: 1.5,
      elevation: isDark ? 0 : 1,
    },
    alertActionBtnText: {
      color: isDark ? '#FFFFFF' : '#16171B',
      fontSize: 12,
      fontWeight: '700',
    },
    alertCloseBtn: {
      width: 26,
      height: 26,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 4,
    },

    // SEGMENTED TABS
    segmentContainer: {
      flexDirection: 'row',
      backgroundColor: isDark ? (colors.bg1 || '#16171B') : '#F4F5F7',
      borderRadius: 12,
      borderWidth: 1,
      borderColor: isDark ? 'transparent' : 'rgba(22, 23, 27, 0.06)',
      padding: 4,
      marginBottom: 14,
    },
    segmentTab: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 8,
      borderRadius: 9,
    },
    segmentTabActive: {
      backgroundColor: isDark ? (colors.bg2 || '#22242B') : '#FFFFFF',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.06,
      shadowRadius: 3,
      elevation: isDark ? 0 : 2,
    },
    segmentTabText: {
      color: colors.text3 || '#71747A',
      fontSize: 13,
      fontWeight: '600',
    },
    segmentTabTextActive: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontWeight: '700',
    },
    badgePill: {
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.12)' : '#E5E7EB',
      borderRadius: 10,
      paddingHorizontal: 6,
      paddingVertical: 1,
      marginLeft: 6,
    },
    badgePillActive: {
      backgroundColor: isDark ? '#FFFFFF' : '#16171B',
    },
    badgeText: {
      color: isDark ? (colors.text2 || '#A2A6B0') : '#4B5563',
      fontSize: 11,
      fontWeight: '700',
    },
    badgeTextActive: {
      color: isDark ? '#0D0E10' : '#FFFFFF',
    },

    // LIST & CARDS
    itemsList: {
      gap: 10,
      marginBottom: 14,
    },
    emptyState: {
      paddingVertical: 32,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyText: {
      color: colors.text3 || '#71747A',
      fontSize: 14,
    },
    card: {
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderRadius: 14,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.08)',
      padding: 14,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.03,
      shadowRadius: 4,
      elevation: isDark ? 0 : 1,
    },
    itemHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    itemHeaderLeft: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    itemSymbol: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 15,
      fontWeight: '700',
    },
    posSideBadge: {
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 2.5,
      marginLeft: 8,
    },
    longBadge: {
      backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.12)',
    },
    posSideBadgeText: {
      fontSize: 11,
      fontWeight: '700',
    },
    longBadgeText: {
      color: isDark ? '#10B981' : '#059669',
      fontSize: 11,
      fontWeight: '700',
    },
    shortBadge: {
      backgroundColor: isDark ? 'rgba(244, 63, 94, 0.15)' : 'rgba(244, 63, 94, 0.12)',
    },
    shortBadgeText: {
      color: isDark ? '#F43F5E' : '#E11D48',
      fontSize: 11,
      fontWeight: '700',
    },
    itemHeaderRight: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    itemPnl: {
      fontSize: 15,
      fontWeight: '700',
    },
    itemMoreBtn: {
      width: 48,
      height: 48,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: -10,
      marginLeft: 4,
    },
    itemPriceRow: {
      color: colors.text2 || (isDark ? '#A2A6B0' : '#525866'),
      fontSize: 12,
      marginTop: 8,
      fontWeight: '500',
    },
    itemBottomRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: 6,
    },
    itemTpSl: {
      color: colors.text3 || '#71747A',
      fontSize: 12,
      marginTop: 4,
    },
    riskBarWrapper: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    riskTrack: {
      width: 70,
      height: 4,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
      borderRadius: 2,
      overflow: 'hidden',
    },
    riskFill: {
      height: '100%',
      borderRadius: 2,
    },
    riskText: {
      fontSize: 11,
      fontWeight: '600',
      marginLeft: 6,
    },

    // SUMMARY CARD
    summaryCard: {
      flexDirection: 'row',
      backgroundColor: colors.bg1 || (isDark ? '#16171B' : '#FFFFFF'),
      borderRadius: 14,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.08)',
      padding: 14,
      justifyContent: 'space-between',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.03,
      shadowRadius: 4,
      elevation: isDark ? 0 : 1,
    },
    summaryCol: {
      width: '47%',
      gap: 6,
    },
    summaryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    summaryLabel: {
      color: colors.text3 || '#71747A',
      fontSize: 11.5,
    },
    summaryValue: {
      color: colors.text1 || (isDark ? '#FFFFFF' : '#16171B'),
      fontSize: 11.5,
      fontWeight: '600',
    },

    // BOTTOM SHEETS & POPUP DIALOGS
    bottomSheetBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.65)',
      justifyContent: 'flex-end',
      alignItems: 'center',
    },
    backdropTouchArea: {
      ...StyleSheet.absoluteFill,
    },
    sheetHandle: {
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.2)' : 'rgba(22, 23, 27, 0.15)',
      alignSelf: 'center',
      marginBottom: 16,
    },
    bottomSheetContainer: {
      width: '100%',
      backgroundColor: isDark ? '#121316' : '#FFFFFF',
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      borderBottomLeftRadius: 0,
      borderBottomRightRadius: 0,
      borderWidth: 1,
      borderBottomWidth: 0,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
      paddingHorizontal: 20,
      paddingTop: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: -10 },
      shadowOpacity: isDark ? 0.5 : 0.15,
      shadowRadius: 20,
      elevation: 20,
    },
    sheetHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 4,
    },
    sheetTitle: {
      color: isDark ? '#FFFFFF' : '#16171B',
      fontSize: 19,
      fontWeight: '700',
    },
    sheetSubtitle: {
      color: isDark ? '#8E929B' : '#71747A',
      fontSize: 13,
      lineHeight: 18,
      marginTop: 4,
      marginBottom: 16,
    },
    sheetCloseBtn: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.05)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    sheetDescription: {
      color: isDark ? '#FFFFFF' : '#71747A',
      fontSize: 13,
      lineHeight: 18,
      marginBottom: 6,
    },
    sheetSubDescription: {
      color: isDark ? '#8E929B' : '#16171B',
      fontSize: 12.5,
      lineHeight: 17,
      marginBottom: 20,
    },

    // POSITION INFO BOX (Seen in all 6 screenshots!)
    sheetPosInfoBox: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      backgroundColor: isDark ? '#1F2026' : '#F4F5F7',
      borderRadius: 10,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(22, 23, 27, 0.08)',
      paddingVertical: 10,
      paddingHorizontal: 14,
      marginBottom: 16,
    },
    sheetPosInfoCol: {
      flex: 1,
    },
    sheetPosInfoLabel: {
      color: '#71747A',
      fontSize: 11,
      marginBottom: 3,
    },
    sheetPosInfoValue: {
      color: isDark ? '#FFFFFF' : '#16171B',
      fontSize: 13,
      fontWeight: '700',
    },

    // SIZE PILLS (Close at market & limit)
    sheetFieldLabel: {
      color: '#71747A',
      fontSize: 11.5,
      fontWeight: '600',
      marginBottom: 8,
    },
    sizePillsRow: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 12,
    },
    sizePill: {
      flex: 1,
      height: 38,
      backgroundColor: isDark ? '#1E2026' : '#F4F5F7',
      borderRadius: 8,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.08)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    sizePillActive: {
      backgroundColor: isDark ? '#FFFFFF' : '#16171B',
      borderColor: isDark ? '#FFFFFF' : '#16171B',
    },
    sizePillText: {
      color: isDark ? '#FFFFFF' : '#16171B',
      fontSize: 12,
      fontWeight: '600',
    },
    sizePillTextActive: {
      color: isDark ? '#0D0E10' : '#FFFFFF',
      fontWeight: '700',
    },

    // INPUT BOXES (Limit price, TP/SL, Margin)
    sheetInputRow: {
      height: 46,
      backgroundColor: isDark ? '#1E2026' : '#F4F5F7',
      borderRadius: 10,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(22, 23, 27, 0.1)',
      paddingHorizontal: 14,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12,
    },
    sheetInputLabel: {
      color: '#71747A',
      fontSize: 12.5,
      fontWeight: '500',
    },
    sheetInputRight: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    sheetTextInput: {
      color: isDark ? '#FFFFFF' : '#16171B',
      fontSize: 13.5,
      fontWeight: '600',
      textAlign: 'right',
      minWidth: 80,
      paddingVertical: 0,
    },
    sheetCurrencyText: {
      color: '#71747A',
      fontSize: 12.5,
      marginLeft: 6,
    },

    // BUTTONS
    sheetButtonsRow: {
      flexDirection: 'row',
      gap: 12,
    },
    sheetCancelBtn: {
      flex: 1,
      height: 48,
      backgroundColor: isDark ? '#1C1E23' : '#FFFFFF',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(22, 23, 27, 0.14)',
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sheetCancelBtnText: {
      color: isDark ? '#FFFFFF' : '#16171B',
      fontSize: 14,
      fontWeight: '600',
    },
    sheetDestructiveBtn: {
      flex: 1.3,
      height: 48,
      backgroundColor: '#E53E3E',
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sheetDestructiveBtnText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '700',
    },

    // SHARE PNL CARD & BUTTONS
    shareGradientCard: {
      width: '100%',
      backgroundColor: '#255BF0',
      borderRadius: 14,
      overflow: 'hidden',
      paddingVertical: 20,
      paddingHorizontal: 20,
      position: 'relative',
    },
    shareContent: {
      position: 'relative',
      zIndex: 2,
      gap: 10,
    },
    shareCardHeader: {
      color: 'rgba(255, 255, 255, 0.85)',
      fontSize: 13,
      fontWeight: '500',
    },
    shareCardBigPercent: {
      color: '#FFFFFF',
      fontSize: 34,
      fontWeight: '700',
      letterSpacing: -0.5,
      marginVertical: 2,
    },
    shareCardFooter: {
      color: 'rgba(255, 255, 255, 0.85)',
      fontSize: 13,
      fontWeight: '500',
    },
    shareNoteText: {
      color: isDark ? '#8E929B' : '#71747A',
      fontSize: 12.5,
      lineHeight: 18,
      marginTop: 16,
      marginBottom: 20,
    },
    shareCopyBtn: {
      flex: 1,
      height: 48,
      backgroundColor: isDark ? '#FFFFFF' : '#16171B',
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    shareCopyBtnText: {
      color: isDark ? '#0D0E10' : '#FFFFFF',
      fontSize: 14,
      fontWeight: '700',
    },
  });
