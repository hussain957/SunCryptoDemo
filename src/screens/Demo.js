// 07MAY IOS

import React, { useEffect, useCallback, useState, useRef, useContext } from 'react';
import {
    Text,
    View,
    TouchableOpacity,
    StyleSheet,
    TextInput,
    Modal,
    ScrollView,
    Image,
    SafeAreaView,
    Switch, KeyboardAvoidingView, Platform,
    LogBox,
    Alert,
    ImageBackground, TouchableWithoutFeedback, Keyboard,
    Animated as RNAnimated,
    ActivityIndicator
} from 'react-native';
import ColorPath from '../../assets/ColorPath';
import FontPath from '../../assets/FontPath';
import {
    widthPercentageToDP as wp,
    heightPercentageToDP as hp,
} from 'react-native-responsive-screen';
import { useSelector } from 'react-redux';
import ImagePath from '../../assets/ImagePath';
import { BlockchainUrl, FutureUrl, OnboardingUrl, TradeUrl } from '../../component/ApiCall';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import ActivityIndicatorApp from '../../component/ActivityIndicatorApp';
import Toast from 'react-native-simple-toast';
import { useFocusEffect, useIsFocused, useRoute } from '@react-navigation/native';
import { validators } from '../../component/Validation';
import ApiResponseHandler from '../../component/ApiResponseHandler';
import NetInfo from '@react-native-community/netinfo';
import DeviceInfo from 'react-native-device-info';
import Slider from '@react-native-community/slider';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle, withSprin, withSpring } from 'react-native-reanimated';
import { io } from 'socket.io-client';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import LinearGradient from 'react-native-linear-gradient';
import ViewShot from "react-native-view-shot";
import Share from 'react-native-share';
import QRCode from 'react-native-qrcode-svg';
import FutureChart from '../FutureChart';
import { AppState } from 'react-native';
import { usePostHog } from 'posthog-react-native';
import EnforceKycModal from '../../component/EnforceKycModal';
import ReactNativeHapticFeedback from 'react-native-haptic-feedback';

const ENFORCE_KYC_TRIGGER_KEY = 'enforce_kyc_trigger';

const CustomSlider = ({ value, onValueChange, minimumValue = 0, maximumValue = 100, onSlidingComplete, Theme, activeColor, style, renderBubbleText }) => {
    const finalActiveColor = activeColor || (Theme === 'Dark' ? '#FFFFFF' : '#000000');
    const [localValue, setLocalValue] = useState(value || 0);
    const isSliding = useRef(false);
    const throttleRef = useRef(0);
    const lastVibrationRef = useRef(0);

    useEffect(() => {
        if (!isSliding.current) {
            setLocalValue(value || 0);
        }
    }, [value]);

    const handleValueChange = (val) => {
        isSliding.current = true;
        setLocalValue(val);

        const now = Date.now();
        // Throttle external updates to prevent heavy re-renders of the Futures screen
        if (now - throttleRef.current > 100) {
            throttleRef.current = now;
            if (onValueChange) onValueChange(val);
        }

        if (now - lastVibrationRef.current > 80) {
            const range = maximumValue - minimumValue;
            const ticks = [
                minimumValue,
                minimumValue + range * 0.25,
                minimumValue + range * 0.5,
                minimumValue + range * 0.75,
                maximumValue,
            ];
            let shouldVibrate = false;
            for (let t of ticks) {
                if (Math.abs(val - t) <= (range * 0.05)) {
                    shouldVibrate = true;
                    break;
                }
            }
            if (shouldVibrate) {
                lastVibrationRef.current = now;
                try {
                    ReactNativeHapticFeedback.trigger("selection", {
                        enableVibrateFallback: true,
                        ignoreAndroidSystemSettings: true
                    });
                } catch (e) { }
            }
        }
    };

    const handleSlidingComplete = (val) => {
        let finalVal = val;
        let didSnap = false;
        const range = maximumValue - minimumValue;

        const ticks = [
            minimumValue,
            minimumValue + range * 0.25,
            minimumValue + range * 0.5,
            minimumValue + range * 0.75,
            maximumValue,
        ];

        for (let t of ticks) {
            if (Math.abs(val - t) <= (range * 0.05)) {
                finalVal = t;
                didSnap = true;
                break;
            }
        }

        if (didSnap) {
            try {
                ReactNativeHapticFeedback.trigger("impactLight", {
                    enableVibrateFallback: true,
                    ignoreAndroidSystemSettings: false
                });
            } catch (e) { }
        }

        setLocalValue(finalVal);
        if (onSlidingComplete) onSlidingComplete(finalVal);
        isSliding.current = false;
    };

    const range = maximumValue - minimumValue;
    let percentage = range > 0 ? ((localValue - minimumValue) / range) * 100 : 0;
    percentage = Math.max(0, Math.min(100, percentage));

    const ticks = [
        { value: minimumValue, pos: '0%' },
        { value: minimumValue + range * 0.25, pos: '25%' },
        { value: minimumValue + range * 0.5, pos: '50%' },
        { value: minimumValue + range * 0.75, pos: '75%' },
        { value: maximumValue, pos: '100%' },
    ];

    return (
        <View style={[{ width: '100%', height: 40, position: 'relative', marginBottom: hp(2), marginTop: hp(1) }, style]}>
            <View style={{ position: 'absolute', left: 16, right: 16, top: -8, height: 20, zIndex: 100 }}>
                <Text style={{
                    position: 'absolute', left: `${percentage}%`, transform: [{ translateX: -18 }],
                    fontSize: 11, fontWeight: '700', color: finalActiveColor,
                    backgroundColor: Theme === 'Dark' ? '#1C1C1E' : '#F2F2F7',
                    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden', textAlign: 'center', minWidth: 36
                }}>
                    {renderBubbleText ? renderBubbleText(localValue, percentage) : `${Math.round(percentage)}%`}
                </Text>
            </View>
            <View style={{ position: 'absolute', left: 16, right: 16, height: 12, top: 14, pointerEvents: 'none', zIndex: 20 }}>
                <View style={{ backgroundColor: Theme === 'Dark' ? 'rgba(255, 255, 255, 0.15)' : 'rgba(0, 0, 0, 0.15)', position: 'absolute', left: 0, right: 0, height: 2, borderRadius: 1, top: '50%', transform: [{ translateY: -1 }] }} />
                <View style={{ backgroundColor: finalActiveColor, position: 'absolute', left: 0, width: `${percentage}%`, height: 2, borderRadius: 1, top: '50%', transform: [{ translateY: -1 }] }} />
                {ticks.map((tick, index) => {
                    const isActive = localValue >= tick.value;
                    return (
                        <View key={index} style={{
                            position: 'absolute', left: tick.pos, top: '50%', transform: [{ translateX: -6 }, { translateY: -6 }],
                            backgroundColor: Theme === 'Dark' ? '#080C14' : '#FFFFFF',
                            borderColor: isActive ? finalActiveColor : (Theme === 'Dark' ? '#3A3A3C' : '#E5E5EA'),
                            borderWidth: 1.5, width: 12, height: 12, borderRadius: 6
                        }} />
                    );
                })}
            </View>
            <View style={{ position: 'absolute', left: 16, right: 16, height: 12, top: 14, pointerEvents: 'none', zIndex: 30 }}>
                <View style={{
                    position: 'absolute', left: `${percentage}%`, top: '50%', transform: [{ translateX: -8 }, { translateY: -8 }],
                    width: 16, height: 16, borderRadius: 8, backgroundColor: Theme === 'Dark' ? '#17181A' : '#FFFFFF',
                    borderColor: finalActiveColor, borderWidth: 3
                }} />
            </View>
            <Slider
                value={localValue} onValueChange={handleValueChange} onSlidingComplete={handleSlidingComplete}
                minimumValue={minimumValue} maximumValue={maximumValue} step={(maximumValue - minimumValue) / 100} tapToSeek={true}
                minimumTrackTintColor="transparent" maximumTrackTintColor="transparent" thumbTintColor="transparent"
                thumbImage={{ uri: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=' }}
                style={{ width: '100%', height: 40, position: 'absolute', top: 0, left: 0, zIndex: 40 }}
            />
        </View>
    );
};

const Futures = ({ navigation, route }) => {
    const [sharePreviewLoaderShown, setSharePreviewLoaderShown] = useState(false);

    const appState = useRef(AppState.currentState);
    const wsTickerRef = useRef(null);
    const wsOrderbookRef = useRef(null);
    const pingTickerRef = useRef(null);
    const pingOrderbookRef = useRef(null);
    const Theme = useSelector(store => store.ThemeReducer);

    var isFocused = useIsFocused();
    var isFocusedBtc = useIsFocused();
    var socketFocused = useIsFocused();
    var symbolBTC = 'BTCUSDT';
    var routedata = useRoute();
    const socketloader = [1, 2, 3, 4, 5, 6, 7];
    var symbol = '';
    var coindecimal = '';
    var selectSell = '';
    var price_decimal = '';
    var qty_decimal = '';
    var WebSocketUrl = '';
    var pair_id = '';
    var base_asset_symbol = '';
    var quote_asset_symbol = '';

    if (routedata?.params) {
        symbol = routedata?.params?.symbol;
        coindecimal = routedata?.params?.coindecimal;
        pair_id = routedata?.params?.pair_id;
        selectSell = routedata?.params?.selectSell;
        price_decimal = routedata?.params?.price_decimal;
        qty_decimal = routedata?.params?.qty_decimal;
        base_asset_symbol = routedata?.params?.base_asset_symbol;
        quote_asset_symbol = routedata?.params?.quote_asset_symbol;
        WebSocketUrl = route?.params?.url;
    }
    const currenciesdata = route?.params?.currenciesdata;
    const previousPrice = useRef(null);
    const [socketLoaderOrder, setSocketLoaderOrder] = useState(false);
    const [inlineChartMode, setInlineChartMode] = useState(false);
    const [inlineChartPreload, setInlineChartPreload] = useState(false);
    const [modal_visible_position_details, setModal_visible_position_details] = useState(false);
    const [priceColor1, setPriceColor1] = useState(Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack);
    const [priceColor, setPriceColor] = useState(Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack);
    const [changeFav, setChangeFav] = useState('');
    const [loaderAgain, setLoaderAgain] = useState(false);
    const [tickerLoader, setTickerLoader] = useState(false);
    const [modal_TP, setModal_TP] = useState(false);
    const [mini_OrderQty, setMini_OrderQty] = useState('');
    const [funding_rate, setFunding_rate] = useState('');
    const [mark_price, setMark_price] = useState('');
    const [next_funding_time, setNext_funding_time] = useState('');
    const [open_interest, setOpen_interest] = useState('');
    const [initialMargin, setInitialMargin] = useState('');
    const [usdtBal, setUsdtBal] = useState('');
    const [modalVisibleWarning, setModalVisibleWarning] = useState(false);
    const [modal_TP_Open, setModal_TP_Open] = useState(false);
    const [max_OrderQty, setMax_OrderQty] = useState('');
    const [max_OrderQty_Mkt, setMax_OrderQty_Mkt] = useState('');
    // const [modal_modify_TP_Open, setModal_modify_TP_Open] = useState(false);
    const [modal_modify, setModal_modify] = useState(false);
    const [modal_TS, setModal_TS] = useState(false);
    const [modal_AM, setModal_AM] = useState(false);
    const [modal_deposit, setModal_deposit] = useState(false);
    const [modal_withdraw, setModal_withdraw] = useState(false);
    const [withdraw_amount, setWithdraw_amount] = useState('');
    const [price_open_order_modify, setPrice_open_order_modify] = useState('');
    const [amount_open_order_modify, setAmount_open_order_modify] = useState('');
    const [modal_close_by, setModal_close_by] = useState(false);
    const [tickerLoaderAgain, setTickerLoaderAgain] = useState(false);
    const buttonRef = useRef(null);
    const buttonRef_open = useRef(null);
    const [buttonCoords, setButtonCoords] = useState({ x: 0, y: 0 });
    const [buttonCoords_open, setButtonCoords_open] = useState({ x: 0, y: 0 });
    const [pricebuy, setPriceBuy] = useState('');
    const [stopPrice, setStopPrice] = useState('');
    const [amountbuy, setAmountBuy] = useState('');
    const [socketAsk, setSocketAsk] = useState([]);
    const [isChecked, setIsChecked] = useState(false);
    const [isChecked_SL, setIsChecked_SL] = useState(false);
    const [limit_TS, setLimit_TS] = useState(false);
    const [post_only_limit, setPost_only_limit] = useState(false);
    const [trailing_stop, setTrailing_stop] = useState('');
    const [deposit_amount, setDeposit_amount] = useState('');
    const [increase_margin_value, setIncrease_margin_value] = useState('');
    const [decrease_margin_value, setDecrease_margin_value] = useState('');
    const [limit_price_close, setLimit_price_close] = useState('');
    const [close_qty_market, setClose_qty_market] = useState('');
    const [limit_qty_close, setLimit_qty_close] = useState('');
    const [trailing_stop_price, setTrailing_stop_price] = useState('');
    const [socketBid, setSocketBid] = useState([]);
    const [roi_percentage_TP, setRoi_percentage_TP] = useState('');
    const [roi_percentage_SL, setRoi_percentage_SL] = useState('');
    const [loader, setLoader] = useState(false);
    const [maxVolumeBid, setMaxVolumeBid] = useState('');
    const [maxVolumeAsk, setMaxVolumeAsk] = useState('');
    const [take_profit_price, setTake_profit_price] = useState('');
    const [take_profit_price_Mkt, setTake_profit_price_Mkt] = useState('');
    const [take_profit_price_open, setTake_profit_price_open] = useState('');
    const [stop_loss_price_open, setStop_loss_price_open] = useState('');
    const [roi_percentage_TP_open, setRoi_percentage_TP_open] = useState('');
    const [roi_percentage_SL_open, setRoi_percentage_SL_open] = useState('');
    // const [take_profit_price_open_modify, setTake_profit_price_open_modify] = useState('');
    // const [stop_loss_price_open_modify, setStop_loss_price_open_modify] = useState('');
    // const [roi_percentage_TP_open_modify, setRoi_percentage_TP_open_modify] = useState('');
    // const [roi_percentage_SL_open_modify, setRoi_percentage_SL_open_modify] = useState('');
    const [stop_loss_price, setStop_loss_price] = useState('');
    const [stop_limit_price_Mkt, setStop_limit_price_Mkt] = useState('');
    const [limitPriceBuy, setLimitPriceBuy] = useState('');
    const [limitPriceSell, setLimitPriceSell] = useState('');
    const [lastPrice, setLastPrice] = useState('');
    const [amountsell, setAmountsell] = useState('');
    const [clickedPosition, setClickedPosition] = useState(true);
    const [clickedOpenOrder, setClickedOpenOrder] = useState(false);
    const [partial_pos_qty, setPartial_pos_qty] = useState('');
    const [partial_pos_TP, setPartial_pos_TP] = useState('');
    const [partial_pos_TP_Limit, setPartial_pos_TP_Limit] = useState('');
    const [partial_pos_TP_Roi, setPartial_pos_TP_Roi] = useState('');
    const [partial_pos_SL, setPartial_pos_SL] = useState('');
    const [partial_pos_SL_Limit, setPartial_pos_SL_Limit] = useState('');
    const [partial_pos_SL_Roi, setPartial_pos_SL_Roi] = useState('');
    const [clickedOrderHistory, setClickedOrderHistory] = useState(false);
    const [clicked_entire_position, setClicked_entire_position] = useState(true);
    const [clicked_part_position, setClicked_part_position] = useState(false);
    const [clicked_entire_position_open, setClicked_entire_position_open] = useState(true);
    const [clicked_part_position_open, setClicked_part_position_open] = useState(false);
    const [clicked_increase_position, setClicked_increase_position] = useState(true);
    const [clicked_decrease_position, setClicked_decrease_position] = useState(false);
    const [clicked_limit_close, setClicked_limit_close] = useState(true);
    const [clicked_market_close, setClicked_market_close] = useState(false);
    const [balance, setBalance] = useState('');
    const [margin_balance, setMargin_balance] = useState('');
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [isModalVisible1, setIsModalVisible1] = useState(false);
    const [selectData, setSelectData] = useState('Limit');
    const [selectData1, setSelectData1] = useState('GTC');
    const [selectData_usdt, setSelectData_usdt] = useState('BTC');
    const [modalVisible_usdt, setModalVisible_usdt] = useState(false);
    const [tradingPreferencesModal, setTradingPreferencesModal] = useState(false);
    const [positionModeModal, setPositionModeModal] = useState(false);
    const [positionModeType, setPositionModeType] = useState('');
    const [futuresPositionMode, setFuturesPositionMode] = useState('');
    const [applyAllUsdtPairs, setApplyAllUsdtPairs] = useState(false);
    const [selectData_Open, setSelectData_Open] = useState('Limit Order');
    const [openOrderData, setOpenOrderData] = useState([]);
    const [openOrderData_TP, setOpenOrderData_TP] = useState([]);
    const [openOrderData_trailing, setOpenOrderData_trailing] = useState([]);
    const [isModalVisible_Open, setIsModalVisible_Open] = useState(false);
    const [token, setToken] = useState('');
    const [enforceKyc, setEnforceKyc] = useState(false);
    const [showEnforceKycModal, setShowEnforceKycModal] = useState(false);
    const [orderSelect, setOrderSelect] = useState(1);
    const [entire_position, setEntire_position] = useState(1);
    const [entire_position_open, setEntire_position_open] = useState(1);
    const [increase_margin, setIncrease_margin] = useState(1);
    const [limit_close, setLimit_close] = useState(1);
    const [modalVisibleCross, setModalVisibleCross] = useState(false);
    const [modalVisible_2x, setModalVisible_2x] = useState(false);
    const [price_decimal_btc, setPrice_decimal_btc] = useState('');
    const [qty_decimal_btc, setQty_decimal_btc] = useState('');
    const [position, setPosition] = useState([]);
    const [openOrder, setOpenOrder] = useState([]);
    const [position_item, setPosition_item] = useState('');
    const [openOrder_item, setOpenOrder_item] = useState('');
    const [price_btc, setPrice_btc] = useState('');
    const [qty_step, setQty_step] = useState('');
    const [take_profit_loss, setTake_profit_loss] = useState(false);
    const [take_profit_loss_Mkt, setTake_profit_loss_Mkt] = useState(false);
    const [reduce_only, setReduce_only] = useState(false);
    const [post_only, setPost_only] = useState(false);
    const [uid, setUid] = useState('');
    const [futures_user_id, setFutures_user_id] = useState('')
    const [amountError, setAmountError] = useState('');
    const [focusedFuturesInput, setFocusedFuturesInput] = useState('');
    const [crossMargin, setCrossMargin] = useState(true);
    const [sideBuy, setSideBuy] = useState('Buy');
    const [sideSell, setSideSell] = useState('Sell');
    // const [isolatedMargin, setIsolatedMargin] = useState(false);
    const [margin_mode, setMargin_mode] = useState('');
    const [futures_id, setFutures_id] = useState('');
    const [buyCost, setBuyCost] = useState(0);
    const [liquidation_price, setLiquidation_price] = useState('');
    const [liquidation_price_sell, setLiquidation_price_sell] = useState('');
    const [buyValue, setBuyValue] = useState(0);
    const [sellCost, setSellCost] = useState(0);
    const [sellValue, setSellValue] = useState(0);
    const [reverseModal, setReverseModal] = useState(false);
    const [dontShow, setDontShow] = useState(false);
    const [referralCode, setReferralCode] = useState('');
    const [referralLink, setReferralLink] = useState('');
    const [number, setNumber] = useState([
        '1',
        '0.1',
        '0.01',
        '0.001',
        '0.0001',
        '0.00001',
        '0.000001',
        '0.0000001',
        '0.00000001',
        '0.000000001',
        '0.0000000001',
        '0.00000000001',
    ]);
    const decimalMap = useRef({});
    const nextFunding = Number(next_funding_time);
    const now = Date.now();

    const diff = nextFunding - now;
    const activeFuturesSymbol =
        (WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol) || symbolBTC;
    const inferredBaseCoin = (activeFuturesSymbol || 'BTCUSDT').replace('USDT', '') || 'BTC';
    const inlineChartCurrenciesData = {
        ...(currenciesdata || {}),
        symbol: activeFuturesSymbol,
        price_decimal: currenciesdata?.price_decimal ?? Number(price_decimal || 2),
        quantity_decimal: currenciesdata?.quantity_decimal ?? Number(qty_decimal || 5),
        base_coin: currenciesdata?.base_coin || base_asset_symbol || inferredBaseCoin,
        quote_asset_symbol: currenciesdata?.quote_asset_symbol || quote_asset_symbol || 'USDT',
        base_asset_symbol: currenciesdata?.base_asset_symbol || base_asset_symbol || inferredBaseCoin,
    };

    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);

    const pad = (n) => (n < 10 ? `0${n}` : n);

    let displayText = '';
    if (diff <= 0) {
        displayText = 'Funding time reached';
    } else {
        displayText = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
    }
    const [showResult, setShowResult] = useState(false);
    const [showResultSell, setShowResultSell] = useState(false);

    // const formatNumberBillions = num => {
    //     const value = parseFloat(num);
    //     if (isNaN(value)) return num.toString();

    //     if (value >= 1_000_000_000_000) {
    //         return (value / 1_000_000_000_000).toFixed(2) + 'T';
    //     } else if (value >= 1_000_000_000) {
    //         return (value / 1_000_000_000).toFixed(2) + 'B';
    //     } else if (value >= 1_000_000) {
    //         return (value / 1_000_000).toFixed(2) + 'M';
    //     } else if (value >= 1_000) {
    //         return (value / 1_000).toFixed(2) + 'K';
    //     }
    //     return value.toString();
    // };

    const [toast, setToast] = useState('');

    const showToast = (msg) => {
        setToast(msg);
    };

    const isEnforceKycUser = (profile = {}) => {
        const value = profile?.enforce_kyc;
        return value === true || String(value) === 'true' || String(value) === '1';
    };

    const openKycFlowFromModal = async () => {
        setShowEnforceKycModal(false);
        await AsyncStorage.setItem(ENFORCE_KYC_TRIGGER_KEY, '1');
        if (typeof navigation.openDrawer === 'function') {
            navigation.openDrawer();
            return;
        }
        navigation.getParent?.()?.openDrawer?.();
    };

    const resolveTokenNow = async () => {
        if (token) {
            return token;
        }
        const savedToken = await AsyncStorage.getItem('token');
        if (savedToken) {
            setToken(savedToken);
        }
        return savedToken || '';
    };

    const shouldForceKycNow = async () => {
        try {
            const userProfileRaw = await AsyncStorage.getItem('getUserProfile');
            if (!userProfileRaw) {
                return false;
            }
            const userProfile = JSON.parse(userProfileRaw);
            return isEnforceKycUser(userProfile);
        } catch (e) {
            return false;
        }
    };

    const fetchEnforceKycFromApi = async (resolvedToken) => {
        try {
            const response = await axios({
                url: OnboardingUrl + 'user/getUserProfile',
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${resolvedToken}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200 && response.data?.status === '1') {
                const userProfile = response.data?.data || {};
                await AsyncStorage.setItem('getUserProfile', JSON.stringify(userProfile));
                const shouldEnforce = isEnforceKycUser(userProfile);
                setEnforceKyc(shouldEnforce);
                return shouldEnforce;
            }
        } catch (e) {
        }
        return false;
    };

    useEffect(() => {
        if (toast) {
            const timer = setTimeout(() => {
                setToast("");
            }, 2000);
            return () => clearTimeout(timer);
        }
    }, [toast]);

    useEffect(() => {
        if (!isFocused) {
            return;
        }

        const hydrateKycEnforcement = async () => {
            const userProfileRaw = await AsyncStorage.getItem('getUserProfile');
            if (!userProfileRaw) {
                setEnforceKyc(false);
                return;
            }

            const userProfile = JSON.parse(userProfileRaw);
            const shouldEnforce = Boolean(token) && isEnforceKycUser(userProfile);
            setEnforceKyc(shouldEnforce);

            if (shouldEnforce) {
                setShowEnforceKycModal(true);
            }
        };

        hydrateKycEnforcement();
    }, [isFocused, token]);

    const formatNumberBillions = (num) => {
        const value = parseFloat(num);
        if (isNaN(value)) return "0";

        if (value >= 1_000_000_000_000) {
            return (value / 1_000_000_000_000).toFixed(2).replace(/\.00$/, '') + 'T';
        }
        if (value >= 1_000_000_000) {
            return (value / 1_000_000_000).toFixed(2).replace(/\.00$/, '') + 'B';
        }
        if (value >= 1_000_000) {
            return (value / 1_000_000).toFixed(2).replace(/\.00$/, '') + 'M';
        }
        if (value >= 1_000) {
            return (value / 1_000).toFixed(2).replace(/\.00$/, '') + 'K';
        }

        // small values clean format
        return value.toFixed(6).replace(/\.?0+$/, '');
    };

    const openDropdown = () => {
        if (buttonRef.current) {
            buttonRef.current.measureInWindow((x, y, width, height) => {
                setButtonCoords({ x, y: y + height });
                changeModalVisibility1(true);
            });
        }
    };

    const truncateDecimal = (num, decimals) => {
        const factor = Math.pow(10, decimals);
        return Math.floor(num * factor) / factor;
    };

    const floorToDecimals = (value, decimals) => {
        if (!value || isNaN(value)) return 0;
        const factor = Math.pow(10, decimals);
        return Math.floor(Number(value) * factor) / factor;
    };
    useEffect(() => {
        if (
            amountbuy === '' || parseFloat(amountbuy) <= 0 ||
            pricebuy === '' || parseFloat(pricebuy) <= 0
        ) {
            setShowResult(false);
            setShowResultSell(false);
        }

    }, [amountbuy, pricebuy]);

    const generatePresets = (max) => {
        const mid = Math.floor(max / 5);
        return [1, mid, mid * 2, mid * 3, mid * 4, max];
    };
    const [presets, setPresets] = useState([1, 5, 10]);

    const [leverage, setLeverage] = useState('');
    const [currentLeverage, setCurrentLeverage] = useState(1);
    const [leverageLong, setLeverageLong] = useState('');
    const [leverageShort, setLeverageShort] = useState('');
    const [currentLeverageLong, setCurrentLeverageLong] = useState(1);
    const [currentLeverageShort, setCurrentLeverageShort] = useState(1);

    const [maxLeverage, setMaxLeverage] = useState('');
    const sliderValue = useSharedValue(1);
    const sliderValueLong = useSharedValue(1);
    const sliderValueShort = useSharedValue(1);
    const Leverage_value = Math.min(
        Number(leverage) || 0,
        Number(WebSocketUrl === '' ? maxLeverage : currenciesdata?.max_leverage) || 0
    );
    const maxLev = Number(WebSocketUrl === '' ? maxLeverage : currenciesdata?.max_leverage) || 100;
    const Leverage_value_Long = Math.min(Number(leverageLong) || 1, maxLev);
    const Leverage_value_Short = Math.min(Number(leverageShort) || 1, maxLev);

    const isSameLeverage =
        Leverage_value_Long === Number(currentLeverageLong) &&
        Leverage_value_Short === Number(currentLeverageShort);

    const handlePresetPress = (value) => {
        setLeverage(value);
        sliderValue.value = withSpring(value);
    };

    const animatedThumbStyle = useAnimatedStyle(() => {
        return {
            transform: [{ scale: sliderValue.value === Number(leverage) ? 1.2 : 1 }],
        };
    });

    // Split TP / SL States
    const [splitActiveTab, setSplitActiveTab] = useState('TP'); // 'TP' or 'SL'
    const [splitTpOrders, setSplitTpOrders] = useState([
        { id: 1, price: '', exitQty: '', roi: '', sizePercent: '', inputMode: 'price', qtyMode: 'qty' }
    ]);
    const [splitSlOrders, setSplitSlOrders] = useState([
        { id: 1, price: '', exitQty: '', roi: '', sizePercent: '', inputMode: 'price', qtyMode: 'qty' }
    ]);

    useEffect(() => {
        LogBox.ignoreLogs(['VirtualizedLists should never be nested']);
    }, [])

    const changeModalVisibility = bool => {
        setIsModalVisible(bool);
    };

    const totprice_amut_decimal =
        parseFloat(currenciesdata?.price_decimal) + parseFloat(currenciesdata?.quantity_decimal ?? currenciesdata?.qty_decimal);
    const totprice_amut_decimal_BTC =
        parseFloat(price_decimal_btc) + parseFloat(qty_decimal_btc);

    const Option = [
        { id: 1, title: 'Limit' },
        { id: 2, title: 'Market' },
        { id: 3, title: 'Stop Limit' },
        { id: 4, title: 'Stop Market' },
    ];

    const onPressItem = OptionList => {
        setSelectData(OptionList.title);
        changeModalVisibility(false);
        setAmountBuy('');
        setStopPrice('');
        setBuyCost(0);
        setSellCost(0);
        setBuyValue(0);
        setSellValue(0);
    };

    const changeModalVisibility1 = bool => {
        setIsModalVisible1(bool);
    };

    const Option1 = [
        { id: 1, title: 'GTC (Good Till Cancel)', value: 'GTC' },
        { id: 2, title: 'IOC (Immediate or Cancel)', value: 'IOC' },
        { id: 3, title: 'FOK (Fill or Kill)', value: 'FOK' },
    ];

    const onPressItem1 = OptionList => {
        setSelectData1(OptionList.value);
        changeModalVisibility1(false);
    };

    const OptionList = Option.map((item, index) => {
        return (
            <TouchableOpacity
                onPress={() => {
                    onPressItem(item);
                }}
                key={index}
                style={{ paddingVertical: hp(1) }}>
                <Text
                    style={{
                        color:
                            Theme == 'Dark'
                                ? item?.title === selectData
                                    ? ColorPath.lightgreen
                                    : ColorPath.white
                                : item?.title === selectData
                                    ? ColorPath.lightgreen
                                    : ColorPath.darkblack,
                        fontSize: 15,
                        width: wp(51),
                        textAlign: 'center',
                    }}>
                    {item?.title}
                </Text>
            </TouchableOpacity>
        );
    });

    const OptionList1 = Option1.map((item, index) => {
        return (
            <TouchableOpacity
                onPress={() => {
                    onPressItem1(item);
                }}
                key={index}
                style={{ paddingVertical: hp(1) }}>
                <Text
                    style={{
                        color:
                            Theme == 'Dark'
                                ? item?.value === selectData1
                                    ? ColorPath.lightgreen
                                    : ColorPath.white
                                : item?.value === selectData1
                                    ? ColorPath.lightgreen
                                    : ColorPath.darkblack,
                        fontSize: 15,
                        width: wp(51),
                        textAlign: 'center',
                    }}>
                    {item?.title}
                </Text>
            </TouchableOpacity>
        );
    });



    const formatNumber = (num, limit) => {
        const parsedNum = typeof num === 'string' ? parseFloat(num) : num;
        if (isNaN(parsedNum)) {
            return 'Invalid number';
        }

        if (Number.isInteger(parsedNum)) {
            return parsedNum.toString();
        } else {
            return parsedNum.toFixed(limit).replace(/\.?0+$/, '');
        }
    };

    // var isFocused_uid = useIsFocused();
    // useEffect(() => {
    //     if (isFocused_uid) {
    //         const fetchData = async () => {
    //             try {
    //                 const userProfile = await AsyncStorage.getItem('getUserProfile');
    //                 if (userProfile) {
    //                     const parsedProfile = JSON.parse(userProfile);
    //                     const formattedUserIdName = `${parsedProfile.name.replace(/\s/g, '').slice(0, 3)}${parsedProfile.uid}`;
    //                     setUid(formattedUserIdName);
    //                     sub_account(formattedUserIdName);
    //                 }
    //             } catch (error) {
    //                 console.error('Error fetching user profile:', error);
    //             }
    //         };
    //         fetchData();
    //     }
    // }, [uid, isFocused_uid]);

    // useEffect(() => {
    //     if (isFocused_uid) {
    //         const fetchData = async () => {
    //             try {
    //                 const userProfile = await AsyncStorage.getItem('getUserProfile');
    //                 if (userProfile) {
    //                     const parsedProfile = JSON.parse(userProfile);
    //                     const formattedUserIdName = `${parsedProfile.name.replace(/\s/g, '').slice(0, 3)}${parsedProfile.uid}`;
    //                     const stored = await AsyncStorage.getItem('futures_acc_id');
    //                     if (!stored) {
    //                         sub_account(formattedUserIdName);
    //                     } else {
    //                         setFutures_user_id(stored);
    //                     }
    //                 }
    //             } catch (error) {
    //                 console.error('Error fetching user profile:', error);
    //             }
    //         };
    //         fetchData();
    //     }
    // }, [isFocused_uid]);

    // var isFocused_id = useIsFocused();
    // useEffect(() => {
    //     if (isFocused_id) {
    //         const fetchData2 = async () => {
    //             try {
    //                 const futures_id = await AsyncStorage.getItem('futures_acc_id')
    //                 if (futures_id) {
    //                     const parsedProfile = JSON.parse(futures_id);
    //                     setFutures_id(parsedProfile);
    //                     Get_Margin(parsedProfile);
    //                     Get_Leverage(parsedProfile);
    //                     Get_Balance(parsedProfile);
    //                     Get_Positions(parsedProfile);
    //                 }
    //             } catch (error) {
    //                 console.error('Error fetching user profile:', error);
    //             }
    //         };
    //         fetchData2();
    //     }
    // }, [isFocused_id]);

    // useEffect(() => {
    //     if (modalVisible_usdt) {
    //     }
    // }, [modalVisible_usdt]);

    var isFocused_user_id = useIsFocused();
    useEffect(() => {
        if (isFocused_user_id) {
            setSelectData_usdt(WebSocketUrl === '' ? 'BTC' : currenciesdata?.base_coin);
            setBuyCost(0)
            setSellCost(0)
            setBuyValue(0)
            setSellValue(0)
            const fetchData = async () => {
                try {
                    const tokens = await AsyncStorage.getItem('token')
                    // Getbuysellbalance(tokens);
                    // CheckFav(tokens);
                    // setToken(tokens);
                    // Market_Setting(tokens);
                    sub_account(tokens);
                    setToken(tokens);
                    Market_Setting(tokens);
                    GetRefferal(tokens);
                    Get_position_mode(tokens);
                    // Get_Margin(tokens);
                    // Get_Leverage(tokens);
                    // Get_Balance(tokens);
                    // Get_Positions(tokens);
                } catch (error) {
                    // console.error('Error fetching user profile:', error);
                }
            };
            fetchData();
        }
    }, [isFocused_user_id]);

    async function Get_position_mode(Token) {
        try {
            const data = {
                // quote_coin: 'USDT',
                symbol: WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol,
            }
            const response = await axios({
                url: `${FutureUrl}get-position-mode`,
                method: 'POST',
                data: data,
                headers: {
                    Authorization: `Bearer ${Token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    setPositionModeType(response.data.data.position_mode);
                    setFuturesPositionMode(response.data.data.position_mode);
                    Get_Leverage(Token);
                } else {
                    setToast(response.data.message);
                }
            }
        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }

    async function Swich_position_mode() {
        try {
            const data = {
                // quote_coin: 'USDT',  
                // symbol: WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol,
                // category: mode,
                mode: futuresPositionMode == 'Hedge' ? '3' : '0',
                // ...(applyAllUsdtPairs == true && { coin: "USDT" }),
                ...(applyAllUsdtPairs ? { coin: "USDT" } : { symbol: WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol }),
            }
            const response = await axios({
                url: `${FutureUrl}switch-position-mode`,
                method: 'POST',
                data: data,
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    setFuturesPositionMode(futuresPositionMode == 'Hedge' ? 'One-way' : 'Hedge');
                    setToast(response.data.message);
                    setPositionModeModal(false);
                    Get_position_mode(token);
                    Get_Leverage(token);
                } else {
                    setToast(response.data.message);
                }
            }
        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }

    const sub_account = async (Token) => {
        try {
            const response = await axios({
                url: `${FutureUrl}create-sub-account`,
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${Token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    // Getbuysellbalance(Token);
                    // Get_Positions_Socket(Token);
                    // Get_OrderUpdate_Socket(Token);
                    CheckFav(Token);
                    Get_Margin(Token);
                    Get_Leverage(Token);
                    Get_Balance(Token);
                    Get_Positions(Token);
                    Get_Open_Orders(Token);
                    Get_Open_Orders_TP(Token);
                    Get_Open_Orders_Trailing(Token)
                }
                // console.log('response', response.data);
                // const id = response.data.data.user_id.toString();
                // setFutures_user_id(id);
                // AsyncStorage.setItem('futures_acc_id', id);
            } else {
                // console.log('response', response.data);
                // setFutures_user_id(''); 
                // setToast(response.data.message),
            }
        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }
    const posthog = usePostHog();

    useEffect(() => {
        const getUser = async () => {
            try {
                const data = await AsyncStorage.getItem('getUserProfile');
                if (data) {
                    const parsed = JSON.parse(data);
                    setUid(parsed?.uid);
                    posthog.capture(`Clicked ${WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol} Futures`, { uid: parsed?.uid });
                }
            } catch (e) {

            }
        };
        getUser();
    }, []);

    const Get_Open_Orders = async (Token) => {
        try {
            let order_type
            if (selectData_Open === 'Limit Order') {
                order_type = 'order'
            } else if (selectData_Open === 'TP/SL') {
                order_type = 'tpslOrder'
            }
            else if (selectData_Open === 'Trailing Stop') {
                order_type = 'trailingStop'
            }
            var data = {
                quote_coin: 'USDT',
                // order_type: 'order',
            }
            const response = await axios({
                url: `${FutureUrl}get-open-orders`,
                method: 'POST',
                data: data,
                headers: {
                    Authorization: `Bearer ${Token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    console.log('data-------', response.data)
                    posthog.capture('Get Open Orders Futures', {
                        uid: uid,
                        properties: {
                            order_type: order_type,
                            quote_coin: 'USDT',
                        }
                    })
                    // setOpenOrderData(response.data.data);
                    const OpenOrdersData = response?.data?.data || [];
                    OpenOrdersData.forEach((item) => {
                        decimalMap.current[item.symbol] = {
                            price_decimal: item.price_decimal,
                            qty_decimal: item.qty_decimal,
                        };
                    });
                    setOpenOrderData(OpenOrdersData);
                }
                else {
                    posthog.capture('Get Open Orders Futures Failed', {
                        uid: uid,
                        properties: {
                            order_type: order_type,
                            quote_coin: 'USDT',
                            reason: response.data.message
                        }
                    })
                    setToast(response.data.message)
                }
            }
        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }

    const CheckFav = async (Token) => {
        try {
            const response = await axios({
                url: FutureUrl + `check-favorite?symbol=${WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol}`,
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${Token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    setChangeFav(response.data.is_favorite);
                } else {
                    setToast(response.data.message);
                }
            }
        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    };

    const onclick = async () => {
        setLoader(true);
        setChangeFav(!changeFav);
        try {
            let data = {
                symbol: WebSocketUrl === ''
                    ? symbolBTC :
                    currenciesdata?.symbol,
                type: !changeFav
            }
            const response = await axios({
                url: FutureUrl + 'add-favorite',
                method: 'POST',
                data: data,
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },

            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    posthog.capture(`${WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol} ${changeFav ? 'Remove Favorite' : 'Add Favorite'} Futures`, {
                        uid: uid,
                        properties: {
                            symbol: WebSocketUrl === ''
                                ? symbolBTC :
                                currenciesdata?.symbol,
                        }
                    })
                    setLoader(false);
                    setToast(response.data.message);
                } else {
                    posthog.capture(`${WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol} ${changeFav ? 'Remove Favorite' : 'Add Favorite'} Futures Failed`, {
                        uid: uid,
                        properties: {
                            symbol: WebSocketUrl === ''
                                ? symbolBTC :
                                currenciesdata?.symbol,
                            reason: response.data.message
                        }
                    })
                    setLoader(false);
                    setToast(response.data.message);
                }
            }
        } catch (error) {
            if (token) {
                setLoader(false);
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    };

    async function Getbuysellbalance(Token) {
        try {
            {
                let data = {
                    pair_id: 5,
                };
                const response = await axios({
                    url: BlockchainUrl + 'wallet/get-buy-sell-balance',
                    method: 'POST',
                    data: data,
                    headers: {
                        Authorization: `Bearer ${Token}`,
                        'Content-Type': 'application/json',
                    },
                });
                if (response.status === 200) {
                    if (response.data.status == '1') {
                        setUsdtBal(response.data.data.quote_balance);
                    }
                }
            }
        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }

    const Deposit_Api = async () => {
        try {
            var data = {
                coin: 'USDT',
                amount: deposit_amount,
            }
            const response = await axios({
                url: `${FutureUrl}deposit-to-sub-acc`,
                method: 'POST',
                data: data,
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    setToast('Deposit successfully');
                    setModal_deposit(false)
                    setDeposit_amount('')
                    Get_Balance(token)
                    // Getbuysellbalance(token)
                }
                else {
                    setToast(response.data.message)
                }
            }

        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }

    const Withdraw_Api = async () => {
        try {
            var data = {
                coin: 'USDT',
                amount: withdraw_amount,
            }
            const response = await axios({
                url: `${FutureUrl}withdraw-from-sub-acc`,
                method: 'POST',
                data: data,
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    setToast('Withdraw successfully');
                    setModal_withdraw(false)
                    setWithdraw_amount('')
                    Get_Balance(token)

                } else {
                    setToast(response.data.message)
                }
            }

        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }

    const Get_Open_Orders_TP = async (Token) => {
        try {
            let order_type
            if (selectData_Open === 'Limit Order') {
                order_type = 'order'
            } else if (selectData_Open === 'TP/SL') {
                order_type = 'tpslOrder'
            }
            else if (selectData_Open === 'Trailing Stop') {
                order_type = 'trailingStop'
            }
            var data = {
                quote_coin: 'USDT',
                order_type: 'tpslOrder',
            }
            const response = await axios({
                url: `${FutureUrl}get-open-orders`,
                method: 'POST',
                data: data,
                headers: {
                    Authorization: `Bearer ${Token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    setOpenOrderData_TP(response.data.data);
                } else {
                    setToast(response.data.message)
                }
            }

        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }

    const Get_Open_Orders_Trailing = async (Token) => {
        try {
            let order_type
            if (selectData_Open === 'Limit Order') {
                order_type = 'order'
            } else if (selectData_Open === 'TP/SL') {
                order_type = 'tpslOrder'
            }
            else if (selectData_Open === 'Trailing Stop') {
                order_type = 'trailingStop'
            }
            var data = {
                quote_coin: 'USDT',
                order_type: 'trailingStop',
            }
            const response = await axios({
                url: `${FutureUrl}get-open-orders`,
                method: 'POST',
                data: data,
                headers: {
                    Authorization: `Bearer ${Token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    setOpenOrderData_trailing(response.data.data);

                } else {
                    setToast(response.data.message)
                }
            }
        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }
    var isFocused_leverage = useIsFocused();
    useEffect(() => {
        if (isFocused_leverage) {
            if (WebSocketUrl) {
                const apiMaxLeverage = currenciesdata?.max_leverage;
                if (apiMaxLeverage) {
                    setMaxLeverage(apiMaxLeverage);
                    setLeverage(prev => {
                        const safeLeverage = Math.min(prev, apiMaxLeverage);
                        sliderValue.value = safeLeverage;
                        return safeLeverage;
                    });
                }
                if (apiMaxLeverage) {
                    setMaxLeverage(apiMaxLeverage);
                    setPresets(generatePresets(apiMaxLeverage));
                    setLeverage(prev => {
                        const safeLeverage = Math.min(prev, apiMaxLeverage);
                        sliderValue.value = safeLeverage;
                        return safeLeverage;
                    });
                }
            }
        }
    }, [isFocused_leverage]);
    const Market_Setting = async (Token) => {
        try {
            const response = await axios({
                url: `${FutureUrl}market-settings?symbol=${WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol}`,
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${Token}`,
                    'Content-Type': 'application/json',
                },
            });

            if (response.status === 200) {
                if (response.data.status == '1') {
                    const apiMaxLeverage = response.data?.data?.max_leverage;
                    if (apiMaxLeverage) {
                        setMaxLeverage(apiMaxLeverage);
                        setLeverage(prev => {
                            const safeLeverage = Math.min(prev, apiMaxLeverage);
                            sliderValue.value = safeLeverage;
                            return safeLeverage;
                        });
                    }
                    if (apiMaxLeverage) {
                        setMaxLeverage(apiMaxLeverage);
                        setPresets(generatePresets(apiMaxLeverage));
                        setLeverage(prev => {
                            const safeLeverage = Math.min(prev, apiMaxLeverage);
                            sliderValue.value = safeLeverage;
                            return safeLeverage;
                        });
                    }
                    setPrice_decimal_btc(response.data?.data?.price_decimal);
                    setQty_decimal_btc(response.data?.data?.qty_decimal);
                    setQty_step(response.data?.data?.qty_step);
                    setMax_OrderQty(response.data?.data?.maxOrderQty);
                    setMax_OrderQty_Mkt(response.data?.data?.maxMktOrderQty);
                    setMini_OrderQty(response.data?.data?.minOrderQty);
                } else {
                    setToast(response.data.message)
                }
            }
        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }
    const Get_Leverage = async (Token) => {
        try {
            var data = {
                symbol: WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol
            }
            const response = await axios({
                url: `${FutureUrl}get-leverage`,
                method: 'POST',
                data: data,
                headers: {
                    Authorization: `Bearer ${Token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    posthog.capture('Get Leverage Futures', {
                        uid: uid,
                        properties: {
                            symbol: WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol
                        }
                    })
                    setLeverage(response.data.data.leverage);
                    setCurrentLeverage(Number(response?.data?.data?.leverage));
                    sliderValue.value = Number(response?.data?.data?.leverage);
                    const buyLev = Number(response.data.data.buy_leverage || response.data.data.leverage);
                    const sellLev = Number(response.data.data.sell_leverage || response.data.data.leverage);
                    setLeverageLong(buyLev);
                    setLeverageShort(sellLev);
                    setCurrentLeverageLong(buyLev);
                    setCurrentLeverageShort(sellLev);
                    sliderValueLong.value = buyLev;
                    sliderValueShort.value = sellLev;
                }
                else {
                    posthog.capture('Get Leverage failed Futures', {
                        uid: uid,
                        properties: {
                            symbol: WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol,
                            reason: response.data.message
                        }
                    })
                    setToast(response.data.message)
                }
            }

        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }

    const Get_Margin = async (Token) => {
        try {
            const response = await axios({
                url: `${FutureUrl}get-margin-mode?symbol=${WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol}`,
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${Token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    const mode = response.data?.data
                    if (response.data.data == 'REGULAR_MARGIN') {
                        setCrossMargin(true)
                    } else if (response.data.data == 'ISOLATED_MARGIN') {
                        setCrossMargin(false)
                    }
                    setMargin_mode(mode);
                    // setCrossMargin(mode == 'REGULAR_MARGIN');
                    // setIsolatedMargin(mode == 'ISOLATED_MARGIN');
                } else {
                    setToast(response.data.message)
                }
            }
        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }

    const Get_Positions = async (Token) => {
        try {
            const data = {
                quote_coin: 'USDT'
            };
            const response = await axios.post(`${FutureUrl}get-positions`, data, {
                headers: {
                    Authorization: `Bearer ${Token || token}`,
                    'Content-Type': 'application/json',
                },
            });

            if (response.status === 200) {
                if (response.data.status == '1') {
                    posthog.capture('Positions fetched successfully Futures', {
                        uid: uid,
                        properties: {
                            symbol: WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol
                        }
                    })
                    const positionsData = response?.data?.data || [];
                    positionsData.forEach((item) => {
                        decimalMap.current[item.symbol] = {
                            price_decimal: item.price_decimal,
                            qty_decimal: item.qty_decimal,
                        };
                    });
                    setPosition(positionsData);
                    // Get_Balance(token);
                } else {
                    posthog.capture('Positions fetched failed Futures', {
                        uid: uid,
                        properties: {
                            symbol: WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol,
                            reason: response.data.message
                        }
                    })
                    setToast(response.data.message)
                }
            }
        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    };

    // const isFocused_Order = useIsFocused();

    // useEffect(() => {
    //     let isMounted = true;
    //     let socket;

    //     const connectSocket = async () => {
    //         if (!isFocused_Order || !token) return;

    //         const savedToken = await AsyncStorage.getItem("token");

    //         if (!isMounted) return;

    //         socket = io("https://socket.bitzup.com", {
    //             path: '/futures/private/socket.io',
    //             auth: { token: "Bearer " + savedToken },
    //             transports: ["websocket"],
    //             reconnection: true,
    //         });

    //         socket.on("connect", () => {
    //         });

    //         socket.on("connect_error", (err) => {
    //             if (err.message === "Authentication failed") {
    //                 AsyncStorage.removeItem('token').then(() => {
    //                     navigation.reset({
    //                         index: 0,
    //                         routes: [{ name: 'Login' }],
    //                     });
    //                 });
    //             }
    //         });

    //         socket.on("position_update", (data) => {
    //             const real_Position = data.filter((item) => Number(item.size) > 0);
    //             setPosition((prevPositions) => {
    //                 const updated = [...prevPositions];

    //                 real_Position.forEach((newPos) => {
    //                     const index = updated.findIndex((p) => p.symbol === newPos.symbol);
    //                     const decimals = decimalMap.current[newPos.symbol] || {};
    //                     const positionWithDecimals = {
    //                         ...newPos,
    //                         ...decimals,
    //                     };
    //                     if (Number(newPos.size) === 0) {
    //                         if (index !== -1) updated.splice(index, 1);
    //                     } else if (index !== -1) {
    //                         const [existing] = updated.splice(index, 1);
    //                         updated.unshift({ ...existing, ...positionWithDecimals });
    //                     } else {
    //                         updated.unshift(positionWithDecimals);
    //                     }
    //                 });
    //                 return updated;
    //             });
    //         });

    //         socket.on("order_update", (data) => {
    //             data.forEach(order => {
    //                 const isPositionClose =
    //                     order.order_status === "Filled" &&
    //                     order.reduce_only === true &&
    //                     Number(order.filled_qty) > 0;
    //                 if (isPositionClose) {
    //                     setPosition(prevPositions =>
    //                         prevPositions.filter(item => item.symbol !== order.symbol)
    //                     );
    //                 }
    //             });
    //             setOpenOrderData((prevOrders) => {
    //                 const updated = [...prevOrders];

    //                 data.forEach((order) => {
    //                     const decimals = decimalMap.current[order.symbol] || {};
    //                     const cleanOrder = {
    //                         ...order,
    //                         order_price: Number(order.order_price || order.price),
    //                         size: Number(order.size || order.qty),
    //                         ...decimals,
    //                     };

    //                     const index = updated.findIndex(
    //                         (o) => o.order_id === cleanOrder.order_id
    //                     );

    //                     const isFilled =
    //                         cleanOrder.order_status === "Filled" &&
    //                         cleanOrder.reduce_only === false &&
    //                         Number(cleanOrder.filled_qty) > 0;
    //                     if (isFilled) {
    //                         if (index !== -1) updated.splice(index, 1);
    //                         return;
    //                     }

    //                     const isRemove =
    //                         cleanOrder.order_status === "Cancelled" ||
    //                         cleanOrder.order_status === "Rejected" ||
    //                         cleanOrder.order_status === "Closed";

    //                     if (isRemove) {
    //                         if (index !== -1) updated.splice(index, 1);
    //                         return;
    //                     }

    //                     if (index !== -1) {
    //                         const [existing] = updated.splice(index, 1);
    //                         updated.unshift({ ...existing, ...cleanOrder });
    //                     } else {
    //                         updated.unshift(cleanOrder);
    //                     }
    //                 });
    //                 return updated;
    //             });
    //         });

    //         socket.on("disconnect", () => {
    //         });
    //     };

    //     connectSocket();

    //     return () => {
    //         isMounted = false;
    //         if (socket) {
    //             socket.removeAllListeners();
    //             socket.disconnect();
    //         }
    //     };
    // }, [isFocused_Order, token]);


    // var isFocusedSocket = useIsFocused();
    // var socketRef = useRef(null);

    // useEffect(() => {
    //     if (isFocusedSocket) {
    //         const socket = io('https://socket.bitzup.com', {
    //             transports: ['websocket'],
    //         });
    //         socketRef.current = socket;

    //         socket.on('connect', () => {
    //             if (position && position.length > 0) {
    //                 socket.emit('FuturesMarketBySymbol', {
    //                     symbol: position.map(item => item.symbol).filter(Boolean)
    //                 });
    //             }
    //             if (openOrderData && openOrderData.length > 0) {
    //                 socket.emit('FuturesMarketBySymbol', {
    //                     symbol: openOrderData.map(item => item.symbol).filter(Boolean)
    //                 });
    //             }
    //         });

    //         socket.on('FuturesMarketBySymbol', (event) => {
    //             if (!event) return;
    //             const socketData = typeof event === "string" ? JSON.parse(event) : event;
    //             const socketArray = Array.isArray(socketData)
    //                 ? socketData
    //                 : socketData
    //                     ? [socketData]
    //                     : [];
    //             setPosition(prev =>
    //                 prev
    //                     .filter(Boolean)
    //                     .map(pos => {
    //                         const updated = socketArray.find(d => d?.symbol === pos?.symbol);
    //                         if (!updated) return pos;

    //                         const updatedPrice = Number(updated.last_price)
    //                             .toFixed(pos.price_decimal ?? 2);

    //                         return { ...pos, mark_price: updatedPrice };
    //                     })
    //             );
    //             setOpenOrderData(prevOrders =>
    //                 prevOrders.map(order => {
    //                     const updated = socketArray.find(d => d?.symbol === order?.symbol);
    //                     if (!updated) return order;
    //                     return { ...order, mark_price: Number(updated.last_price).toFixed(order.price_decimal ?? 2) };
    //                 })
    //             );
    //         });

    //         socket.on('error', (error) => {
    //         });

    //         socket.on('disconnect', () => {
    //         });

    //         return () => {
    //             socket.disconnect();
    //         };
    //     }
    // }, [isFocusedSocket, position]);

    const Get_Isolated_Margin = async (item) => {
        try {
            let data = {
                symbol: item?.symbol,
                auto_margin: item?.auto_addMargin === 1 ? 0 : 1,
                enabled: item?.auto_addMargin === 1 ? false : true,
                positionId: item?.positionId || item?.position_id || item?.id || '',
                // mode:
                //     positionModeType === "Hedge"
                //         ? item?.side === "Buy"
                //             ? "1"
                //             : "2"
                //         : "0",
            };
            const response = await axios({
                url: `${FutureUrl}auto-isolated-margin`,
                method: 'POST',
                data: data,
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    posthog.capture(`${item?.auto_addMargin === 1 ? 'Disable' : 'Enable'} Auto Margin Futures`, {
                        uid: uid,
                        properties: {
                            symbol: WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol
                        }
                    })
                    setToast(`${item?.auto_addMargin === 1 ? 'Disable' : 'Enable'} Auto Margin`);
                    Get_Margin(token);
                    Get_Balance(token);
                    Get_Positions(token);
                } else {
                    posthog.capture(`${item?.auto_addMargin === 1 ? 'Disable' : 'Enable'} Auto Margin Futures Failed`, {
                        uid: uid,
                        properties: {
                            symbol: WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol,
                            reason: response.data.message
                        }
                    })
                    setToast(response.data.message)
                }
            }

        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    };

    const Add_Isolated_Margin = async (position_item) => {
        try {
            let data = {
                symbol: position_item?.symbol,
                margin: increase_margin == 1 ? Number(increase_margin_value) : -Number(decrease_margin_value),
                // mode:
                //     positionModeType === "Hedge"
                //         ? position_item?.side === "Buy"
                //             ? "1"
                //             : "2"
                //         : "0",
            };
            const response = await axios({
                url: `${FutureUrl}add-isolated-margin`,
                method: 'POST',
                data: data,
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    // setToast(response.data.message)
                    setToast('Margin Adjusted successfully');
                    Get_Margin(token);
                    Get_Balance(token);
                    Get_Positions(token);
                    setIncrease_margin_value('');
                    setDecrease_margin_value('');
                } else {
                    setToast(response.data.message)
                }
            }

        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    };

    const Set_Leverage = async (buyLev, sellLev, leverage) => {
        try {
            const data = {
                symbol: WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol,
                ...(positionModeType === "Hedge" && margin_mode === 'ISOLATED_MARGIN'
                    ? {
                        buy_leverage: String(buyLev),
                        sell_leverage: String(sellLev),
                        leverage: String(leverage),
                    }
                    : {
                        leverage: String(leverage),
                    }),
            }
            const response = await axios({
                url: `${FutureUrl}set-leverage`,
                method: 'POST',
                data: data,
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    posthog.capture('Set Leverage Futures', {
                        uid: uid,
                        properties: {
                            symbol: WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol,
                            buyLeverage: buyLev,
                            sellLeverage: sellLev,
                        }
                    })
                    setToast(response.data.message)
                    Get_Leverage(token);
                    Get_Positions(token);
                } else {
                    posthog.capture('Set Leverage Futures Failed', {
                        uid: uid,
                        properties: {
                            symbol: WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol,
                            buyLeverage: buyLev,
                            sellLeverage: sellLev,
                            reason: response.data.message
                        }
                    })
                    setToast(response.data.message)
                }
            }

        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }

    const Margin_mode_api = async (marginMode) => {
        let toggleMargin
        if (marginMode === 'ISOLATED_MARGIN') {
            toggleMargin = false
            //setCrossMargin(false)
        } else if (marginMode === 'REGULAR_MARGIN') {
            toggleMargin = true
            //setCrossMargin(true)
        }

        try {
            var data = {
                margin_mode: toggleMargin ? 'REGULAR_MARGIN' : 'ISOLATED_MARGIN',
                symbol: WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol,
                // leverage: String(leverage || currentLeverage || 1),
                // ...(positionModeType === 'Hedge' && {
                //     buy_leverage: String(leverageLong || currentLeverageLong || leverage || currentLeverage || 1),
                //     sell_leverage: String(leverageShort || currentLeverageShort || leverage || currentLeverage || 1),
                // }),
            }
            console.log('data', data)
            const response = await axios({
                url: `${FutureUrl}switch-margin-mode`,
                method: 'POST',
                data: data,
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            })
            if (response.status === 200) {
                if (response.data.status == '1') {
                    posthog.capture(`Switch to ${toggleMargin ? 'Cross' : 'Isolated'}-Margin Futures`, {
                        uid: uid,
                        properties: {
                            symbol: WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol
                        }
                    })
                    Get_Positions(token);
                    setToast(`Switch to ${toggleMargin ? 'Cross' : 'Isolated'}-Margin`);
                    Get_Balance(token);
                    Get_Leverage(token);
                    Liq_Price(sideBuy);
                    Liq_Price_Sell(sideSell);
                } else {
                    console.log('get leverage', response.data.message)
                    posthog.capture(`Switch to ${toggleMargin ? 'Cross' : 'Isolated'}-Margin Futures Failed`, {
                        uid: uid,
                        properties: {
                            symbol: WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol,
                            reason: response.data.message
                        }
                    })
                    setToast(response.data.message)
                }
            }

        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }

    const Get_Balance = async (Token) => {
        try {
            var data = {
                coin: 'USDT',
            }
            const response = await axios({
                url: `${FutureUrl}get-balance`,
                method: 'POST',
                data: data,
                headers: {
                    Authorization: `Bearer ${Token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    setBalance(response.data?.data?.coins[0]?.availableBalance);
                    setMargin_balance(response.data?.data?.totalMarginBalance);
                } else {
                    setToast(response.data.message)
                }
            }

        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }
    const Liq_Price = async (side) => {
        try {
            const price = selectData === 'Market' ? Number(lastPrice) : Number(pricebuy);
            const qtyDecimal = WebSocketUrl === '' ? Number(qty_decimal_btc) : Number(currenciesdata?.quantity_decimal ?? currenciesdata?.qty_decimal) || 0;
            let qty = 0;
            if (amountbuy && !isNaN(parseFloat(amountbuy)) && price > 0) {
                if (selectData_usdt === 'USDT') {
                    qty = floorToDecimals(parseFloat(amountbuy) / price, qtyDecimal);
                } else {
                    qty = floorToDecimals(parseFloat(amountbuy), qtyDecimal);
                }
            }
            const buyLev = positionModeType === 'Hedge' ? Leverage_value_Long : Leverage_value;

            const data = {
                symbol: WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol,
                side: side,
                price: pricebuy > lastPrice ? lastPrice : pricebuy,
                qty: qty,
                leverage: buyLev,
                marginMode: margin_mode == "REGULAR_MARGIN" ? "cross" : "isolated",
                availableBalance: balance
            }
            const response = await axios({
                url: `${FutureUrl}estimate-liquidation-price`,
                method: 'POST',
                data: data,
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    setLiquidation_price(response?.data?.data?.liquidation_price);
                } else {
                    setToast(response.data.message)
                }
            }
        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }
    const Liq_Price_Sell = async (side) => {
        try {
            const price = selectData === 'Market' ? Number(lastPrice) : Number(pricebuy);
            const qtyDecimal = WebSocketUrl === '' ? Number(qty_decimal_btc) : Number(currenciesdata?.quantity_decimal ?? currenciesdata?.qty_decimal) || 0;
            let qty = 0;
            if (amountbuy && !isNaN(parseFloat(amountbuy)) && price > 0) {
                if (selectData_usdt === 'USDT') {
                    qty = floorToDecimals(parseFloat(amountbuy) / price, qtyDecimal);
                } else {
                    qty = floorToDecimals(parseFloat(amountbuy), qtyDecimal);
                }
            }
            const sellLev = positionModeType === 'Hedge' ? Leverage_value_Short : Leverage_value;

            const data = {
                symbol: WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol,
                side: side,
                price: pricebuy > lastPrice ? pricebuy : lastPrice,
                qty: qty,
                leverage: sellLev,
                marginMode: margin_mode == "REGULAR_MARGIN" ? "cross" : "isolated",
                availableBalance: balance
            }
            const response = await axios({
                url: `${FutureUrl}estimate-liquidation-price`,
                method: 'POST',
                data: data,
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    setLiquidation_price_sell(response?.data?.data?.liquidation_price);
                } else {
                    setToast(response.data.message)
                }
            }
        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }
    const trimToDecimals = (value, decimals) => {
        const factor = Math.pow(10, decimals);
        return Math.floor(parseFloat(value) * factor) / factor;
    };
    const qty_decimals = parseFloat(currenciesdata?.quantity_decimal ?? currenciesdata?.qty_decimal)
    const qty_decimal_btcs = parseFloat(qty_decimal_btc)

    useEffect(() => {
        AsyncStorage.getItem("reverse_dont_show").then(val => {
            if (val === "1") {
                setDontShow(true);
            }
        });
    }, []);

    const saveDontShow = async (value) => {
        await AsyncStorage.setItem("reverse_dont_show", value ? "1" : "0");
    };

    const Reverse_Position = async (item) => {
        setPosition_item(item);
        const pref = await AsyncStorage.getItem("reverse_dont_show");

        if (pref === "1") {
            // Reverse_Position_Confirm(item);
            Reverse_Position_Confirm(item);
            return;
        }

        setReverseModal(true);
    };
    // const Reverse_Position_Confirm = async (item) => {
    //     console.log("item", item);
    //     const reverseSide = item.side === 'Buy' ? 'Sell' : 'Buy';
    //     const reverseQty = (parseFloat(item.size) * 2).toFixed(item.qty_decimal || 3);
    //     const symbol = item.symbol;
    //     await saveDontShow(dontShow)

    //     place_order_reverse(
    //         reverseSide,
    //         reverseQty,
    //         symbol,
    //         item.qty_decimal,
    //         item.mark_price,
    //         'Market'
    //     );

    //     setReverseModal(false);
    // };

    // const handleSubmit = (item) => {
    //     if (positionModeType === "Hedge") {
    //         close_position_reverse(item);
    //     } else {
    //         Reverse_Position_Confirm(item);
    //     }
    // }
    const close_position_reverse = async (position_item) => {
        try {
            const data = {
                symbol: position_item?.symbol,
                side: position_item?.side === 'Buy' ? 'Sell' : 'Buy',
                qty: Number(position_item?.size),
                type: 'Market',
                // mode:
                //     positionModeType === "Hedge"
                //         ? position_item?.side === "Buy"
                //             ? "1"
                //             : "2"
                //         : "0",
            }

            const response = await axios({
                url: `${FutureUrl}close-position`,
                method: 'POST',
                data: data,
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    setToast('Position closed successfully');
                    Reverse_Position_Confirm(position_item);
                    Get_Balance(token);
                    // Get_Positions(token);
                } else {
                    setToast(response.data.message)
                }

            }

        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }

    const Reverse_Position_Confirm = async (item) => {
        const reverseSide = item.side;
        const multiplier = positionModeType === "Hedge" ? 1 : 2;
        const reverseQty = (parseFloat(item.size) * multiplier).toFixed(item.qty_decimal || 3);
        const symbol = item.symbol;
        const qty_decimal_symbol = parseFloat(item.qty_decimal);
        const price = item.mark_price;
        const order_type = 'Market';
        await saveDontShow(dontShow);

        place_order_reverse(
            reverseSide,
            reverseQty,
            symbol,
            qty_decimal_symbol,
            price,
            order_type,
            item?.positionId || item?.position_id || item?.id || ''
        );
        setReverseModal(false);
    };

    const place_order_reverse = async (
        side,
        overrideQty = null,
        overrideSymbol = null,
        overrideQtyDecimals = null,
        overridePrice = null,
        overrideType = null,
        overridePositionId = null
    ) => {
        try {
            let qty;

            if (overrideQty !== null && overrideQty !== undefined) {
                qty = parseFloat(overrideQty);
            } else {
                qty = parseFloat(
                    selectData_usdt === 'USDT'
                        ? amount_usdt
                        : amountbuy
                );
            }

            if (isNaN(qty)) qty = 0;

            const finalDecimals =
                overrideQtyDecimals ??
                qty_decimals ??
                3;

            qty = trimToDecimals(qty, finalDecimals);

            // const finalSymbol =
            //     overrideSymbol ??
            //     currenciesdata?.symbol
            const finalSymbol = overrideSymbol;

            let finalPrice = null;
            if ((overrideType ?? selectData) === 'Limit') {
                finalPrice = overridePrice ?? pricebuy;
            }

            const finalType = overrideType ?? selectData;

            const targetPositionId = overridePositionId || position_item?.positionId || position_item?.position_id || position_item?.id || '';

            const data = {
                // mode:
                //     positionModeType === "Hedge"
                //         ? side === "Buy"
                //             ? "1"
                //             : "2"
                //         : "0",
                side: side,
                qty: Number(qty),
                symbol: finalSymbol,
                positionId: targetPositionId,
                // type: finalType,
                // time_in_force:
                //     finalType === 'Market'
                //         ? 'IOC'
                //         : post_only
                //             ? 'PostOnly'
                //             : selectData1,
            };
            console.log("data", data);
            if (finalPrice !== null) {
                data.price = finalPrice;
            }

            if (take_profit_loss_Mkt) {
                if (take_profit_price_Mkt !== '') {
                    data.take_profit = take_profit_price_Mkt;
                }
                if (stop_limit_price_Mkt !== '') {
                    data.stop_loss = stop_limit_price_Mkt
                }
            }
            if (take_profit_loss) {
                if (take_profit_price !== '') {
                    data.take_profit = finalType === 'Market'
                        ? take_profit_price_Mkt
                        : take_profit_price;
                }
                if (stop_loss_price !== '') {
                    data.stop_loss = finalType === 'Market'
                        ? stop_limit_price_Mkt
                        : stop_loss_price;
                }
            }
            if (reduce_only) {
                data.reduce_only = true;
            }
            const response = await axios({
                url: `${FutureUrl}reverse-position`,
                method: 'POST',
                data: data,
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    posthog.capture('Order placed reverse Futures', {
                        uid: uid,
                        properties: {
                            side: side,
                            symbol: finalSymbol,
                            qty: qty,
                            type: finalType,
                            time_in_force:
                                finalType === 'Market'
                                    ? 'IOC'
                                    : post_only
                                        ? 'PostOnly'
                                        : selectData1,
                            price: finalPrice
                        }
                    });
                    setToast('Order placed successfully');
                    setAmountBuy('');
                    setTake_profit_price('');
                    setStop_loss_price('');
                    setTake_profit_price_Mkt('');
                    setStop_limit_price_Mkt('');
                    setBuyCost(0);
                    setSellCost(0);
                    setBuyValue(0);
                    setSellValue(0);
                    Get_Balance(token);
                    Get_Positions(token);
                    Get_Open_Orders(token);
                    Get_Open_Orders_TP(token);
                    Get_Open_Orders_Trailing(token);
                } else {
                    posthog.capture('Order placed reverse failed Futures', {
                        uid: uid,
                        properties: {
                            side: side,
                            symbol: finalSymbol,
                            qty: qty,
                            type: finalType,
                            time_in_force:
                                finalType === 'Market'
                                    ? 'IOC'
                                    : post_only
                                        ? 'PostOnly'
                                        : selectData1,
                            price: finalPrice,
                            reason: response.data.message
                        }
                    });
                    setToast(response.data.message)
                }
            }

        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }

    const place_order = async (
        side,
        overrideQty = null,
        overrideSymbol = null,
        overrideQtyDecimals = null,
        overridePrice = null,
        overrideType = null
    ) => {
        setLoader(true);

        try {
            let qty;

            if (overrideQty !== null && overrideQty !== undefined) {
                qty = parseFloat(overrideQty);
            } else {
                if (selectData_usdt === 'USDT') {
                    const price = (overrideType ?? selectData) === 'Market' ? Number(lastPrice) : Number(overridePrice ?? pricebuy);
                    const qtyDecimal = WebSocketUrl === '' ? Number(qty_decimal_btc) : Number(currenciesdata?.quantity_decimal ?? currenciesdata?.qty_decimal) || 0;
                    qty = floorToDecimals(parseFloat(amountbuy) / price, qtyDecimal);
                } else {
                    const qtyDecimal = WebSocketUrl === '' ? Number(qty_decimal_btc) : Number(currenciesdata?.quantity_decimal ?? currenciesdata?.qty_decimal) || 0;
                    qty = floorToDecimals(parseFloat(amountbuy), qtyDecimal);
                }
            }

            if (isNaN(qty)) qty = 0;

            if (overrideQty === null || overrideQty === undefined) {
                const qtyDecimal = WebSocketUrl === '' ? Number(qty_decimal_btc) : Number(currenciesdata?.quantity_decimal ?? currenciesdata?.qty_decimal) || 0;
                let maxQty = 0;
                if (positionModeType === 'Hedge') {
                    maxQty = side === 'Buy' ? floorToDecimals(max_qty_long, qtyDecimal) : floorToDecimals(max_qty_short, qtyDecimal);
                } else {
                    maxQty = floorToDecimals(max_qty_ow, qtyDecimal);
                }
                qty = Math.min(qty, maxQty);
            }

            if (qty <= 0) {
                setToast('Amount should be greater than 0');
                setLoader(false);
                return;
            }

            const finalDecimals =
                overrideQtyDecimals ??
                (WebSocketUrl === '' ? qty_decimal_btcs : qty_decimals) ??
                3;

            qty = trimToDecimals(qty, finalDecimals);

            const finalSymbol =
                overrideSymbol ??
                (WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol);

            const selectedOrderType = overrideType ?? selectData;
            let finalType = selectedOrderType;
            let finalPrice = null;

            if (selectedOrderType === 'Limit') {
                finalType = 'Limit';
                finalPrice = overridePrice ?? pricebuy;
            } else if (selectedOrderType === 'Market') {
                finalType = 'Market';
            } else if (selectedOrderType === 'Stop Limit') {
                finalType = 'STOP_LIMIT';
                finalPrice = overridePrice ?? pricebuy;
            } else if (selectedOrderType === 'Stop Market') {
                finalType = 'STOP_MARKET';
            }

            const data = {
                // mode:
                //     positionModeType === "Hedge"
                //         ? side === "Buy"
                //             ? "1"
                //             : "2"
                //         : "0",
                side: side,
                qty: qty,
                symbol: finalSymbol,
                type: finalType,
                time_in_force:
                    (finalType === 'Market' || finalType === 'STOP_MARKET')
                        ? 'IOC'
                        : post_only
                            ? 'PostOnly'
                            : selectData1,
                ...(positionModeType === 'Hedge' && {
                    positionSide: side === 'Buy' ? 'LONG' : 'SHORT',
                }),
            };

            if (finalPrice !== null) {
                data.price = Number(finalPrice);
            }

            if (selectedOrderType === 'Stop Limit' || selectedOrderType === 'Stop Market') {
                if (stopPrice !== '') {
                    data.stop_price = Number(stopPrice);
                }
            }

            if (take_profit_loss_Mkt) {
                if (take_profit_price_Mkt !== '') {
                    data.take_profit = take_profit_price_Mkt;
                }
                if (stop_limit_price_Mkt !== '') {
                    data.stop_loss = stop_limit_price_Mkt
                }
            }
            if (take_profit_loss) {
                if (take_profit_price !== '') {
                    data.take_profit = finalType === 'Market'
                        ? take_profit_price_Mkt
                        : take_profit_price;
                }
                if (stop_loss_price !== '') {
                    data.stop_loss = finalType === 'Market'
                        ? stop_limit_price_Mkt
                        : stop_loss_price;
                }
            }

            if (reduce_only) {
                data.reduce_only = true;
            }
            const response = await axios({
                url: `${FutureUrl}place-order`,
                method: 'POST',
                data: data,
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    posthog.capture('Position placed successfully Futures', {
                        uid: uid,
                        properties: {
                            side: side,
                            symbol: finalSymbol,
                            qty: qty,
                            type: finalType,
                            time_in_force:
                                finalType === 'Market'
                                    ? 'IOC'
                                    : post_only
                                        ? 'PostOnly'
                                        : selectData1,
                            price: finalPrice
                        }
                    });
                    setLoader(false);
                    setToast('Order placed successfully');
                    setAmountBuy('');
                    setStopPrice('');
                    setTake_profit_price('');
                    setStop_loss_price('');
                    setTake_profit_price_Mkt('');
                    setStop_limit_price_Mkt('');
                    setBuyCost(0);
                    setSellCost(0);
                    setBuyValue(0);
                    setSellValue(0);
                    Get_Balance(token);
                    Get_Positions(token);
                    Get_Open_Orders(token);
                    Get_Open_Orders_TP(token);
                    Get_Open_Orders_Trailing(token);
                } else {
                    posthog.capture('Position placed failed Futures', {
                        uid: uid,
                        properties: {
                            side: side,
                            symbol: finalSymbol,
                            qty: qty,
                            type: finalType,
                            time_in_force:
                                finalType === 'Market'
                                    ? 'IOC'
                                    : post_only
                                        ? 'PostOnly'
                                        : selectData1,
                            price: finalPrice,
                            reason: response.data.message
                        }
                    })
                    setToast(response.data.message)
                    setLoader(false);
                }
            }

        } catch (error) {
            if (token) {
                setLoader(false);
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }

    const ModiFy_order = async (order_id, symbol) => {
        try {
            var data = {
                symbol: symbol,
                order_id: order_id,
                // price: price_open_order_modify,
                // client_order_id: '',
                // qty: amount_open_order_modify
            }
            if (modal_TP_Open) {
                data.take_profit = take_profit_price_open !==
                    '' ? take_profit_price_open : 0;
                data.tp_trigger_by = 'LastPrice';

                data.stop_loss = stop_loss_price_open !==
                    '' ? stop_loss_price_open : 0;
                data.sl_trigger_by = 'LastPrice';
            }

            if (modal_modify) {
                data.price = price_open_order_modify,
                    // client_order_id: '',
                    data.qty = amount_open_order_modify
            }
            const response = await axios({
                url: `${FutureUrl}modify-order`,
                method: 'POST',
                data: data,
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    posthog.capture('Order modified successfully Futures', {
                        uid: uid,
                        properties: {
                            symbol: symbol,
                            order_id: order_id,
                            price: price_open_order_modify,
                            qty: amount_open_order_modify
                        }
                    })
                    setToast('Order modified successfully');
                    Get_Open_Orders(token);
                    Get_Balance(token);
                    setModal_TP_Open(false);
                    setModal_modify(false);

                } else {
                    posthog.capture('Order modified failed Futures', {
                        uid: uid,
                        properties: {
                            symbol: symbol,
                            order_id: order_id,
                            price: price_open_order_modify,
                            qty: amount_open_order_modify,
                            reason: response.data.message
                        }
                    })
                    setToast(response.data.message)
                }
            }

        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }

    const Cancel_order = async (order_id, symbol) => {
        try {
            var data = {
                symbol: symbol,
                order_id: order_id,
            }
            const response = await axios({
                url: `${FutureUrl}cancel-order`,
                method: 'POST',
                data: data,
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    posthog.capture('Order cancelled successfully Futures', {
                        uid: uid,
                        properties: {
                            symbol: symbol,
                            order_id: order_id,
                        }
                    })
                    setToast('Order cancelled successfully');
                    Get_Balance(token);
                    Get_Open_Orders(token);
                    Get_Open_Orders_TP(token);
                    Get_Open_Orders_Trailing(token);
                } else {
                    posthog.capture('Order cancelled failed Futures', {
                        uid: uid,
                        properties: {
                            symbol: symbol,
                            order_id: order_id,
                            reason: response.data.message
                        }
                    })
                    setToast(response.data.message)
                }
            }

        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }

    const Cancel_All = async (selectData_Open, Token) => {
        try {
            // let order_type
            // if (selectData_Open === 'Limit Order') {
            //     order_type = 'limit'
            // } else if (selectData_Open === 'TP/SL') {
            //     order_type = 'tpslOrder'
            // }
            // else if (selectData_Open === 'Trailing Stop') {
            //     order_type = 'trailingStop'
            // }
            var data = {
                quote_coin: 'USDT',
                // order_type: order_type
            }
            const response = await axios({
                url: `${FutureUrl}cancel-all-order`,
                method: 'POST',
                data: data,
                headers: {
                    Authorization: `Bearer ${Token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    posthog.capture('All Open Order cancelled successfully Futures', {
                        uid: uid,
                        properties: {
                            quote_coin: 'USDT',
                            // order_type: order_type
                        }
                    })
                    setToast('Order cancelled successfully');
                    Get_Balance(token);
                    Get_Open_Orders(token);
                    Get_Open_Orders_TP(token);
                    Get_Open_Orders_Trailing(token);
                    setModalVisibleWarning(false);
                } else {
                    posthog.capture('All Open Order cancelled failed Futures', {
                        uid: uid,
                        properties: {
                            quote_coin: 'USDT',
                            // order_type: order_type,
                            reason: response.data.message
                        }
                    })
                    setToast(response.data.message)
                }
            }
        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }

    const Cancel_All_Position = async () => {
        try {
            const response = await axios({
                url: `${FutureUrl}close-all-position`,
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    posthog.capture('All Position closed successfully Futures', {
                        uid: uid
                    })
                    setToast('All Position closed successfully');
                    Get_Balance(token);
                    Get_Positions()
                } else {
                    posthog.capture('All Position closed failed Futures', {
                        uid: uid,
                        properties: {
                            reason: response.data.message
                        }
                    })
                    setToast(response.data.message)
                }
            }
        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }

    const close_position = async (position_item) => {
        try {
            const data = {
                symbol: position_item?.symbol,
                side: position_item?.side === 'Buy' ? 'Sell' : 'Buy',
                qty: limit_close === 1 ? close_qty_market : limit_qty_close,
                type: limit_close === 1 ? 'Market' : 'Limit',
                // mode:
                //     positionModeType === "Hedge"
                //         ? position_item?.side === "Buy"
                //             ? "1"
                //             : "2"
                //         : "0",
            }
            if (limit_close === 2) {
                data.price = Number(limit_price_close);
                if (post_only_limit) {
                    data.time_in_force = 'PostOnly';
                }
                else {
                    data.time_in_force = 'GTC';
                }
            }

            const response = await axios({
                url: `${FutureUrl}close-position`,
                method: 'POST',
                data: data,
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    posthog.capture('close position successfully Futures', {
                        uid: uid,
                        properties: {
                            symbol: position_item?.symbol,
                            side: position_item?.side === 'Buy' ? 'Sell' : 'Buy',
                            qty: limit_close === 1 ? close_qty_market : limit_qty_close,
                            type: limit_close === 1 ? 'Market' : 'Limit',
                        }
                    })
                    setToast('Position closed successfully');
                    setLimit_qty_close('');
                    setClose_qty_market('');
                    Get_Balance(token);
                    Get_Positions(token);
                } else {
                    posthog.capture('close position failed Futures', {
                        uid: uid,
                        properties: {
                            symbol: position_item?.symbol,
                            side: position_item?.side === 'Buy' ? 'Sell' : 'Buy',
                            qty: limit_close === 1 ? close_qty_market : limit_qty_close,
                            type: limit_close === 1 ? 'Market' : 'Limit',
                            reason: response.data.message
                        }
                    })
                    setToast(response.data.message)
                }
            }
        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }

    const Get_Trading_Stops = async (tpOrdersOverride, slOrdersOverride) => {
        try {
            var data = {
                symbol: position_item?.symbol,
            }
            if (modal_TP) {
                const targetPositionId = position_item?.positionId || position_item?.position_id || position_item?.id || '';
                if (targetPositionId) {
                    data.positionId = targetPositionId;
                }

                const currentTpList = tpOrdersOverride || splitTpOrders || [];
                const currentSlList = slOrdersOverride || splitSlOrders || [];
                const totalSize = Number(position_item?.size) || 0;

                console.log('DEBUG currentTpList raw ======>', JSON.stringify(currentTpList));
                console.log('DEBUG currentSlList raw ======>', JSON.stringify(currentSlList));

                // Format splitTakeProfitOrders
                let splitTakeProfitOrders = currentTpList
                    .filter(o => Number(o?.price) > 0 && Number(o?.exitQty) > 0)
                    .map(o => ({
                        price: Number(o.price),
                        quantity: Number(o.exitQty),
                    }));

                // Fallback: If user entered price in first card or single TP price but left qty blank, default qty to total position size
                if (splitTakeProfitOrders.length === 0) {
                    const fallbackPrice = Number(currentTpList[0]?.price) || Number(take_profit_price) || 0;
                    if (fallbackPrice > 0 && totalSize > 0) {
                        splitTakeProfitOrders = [{
                            price: fallbackPrice,
                            quantity: totalSize,
                        }];
                    }
                }

                // Format splitStopLossOrders
                let splitStopLossOrders = currentSlList
                    .filter(o => Number(o?.price) > 0 && Number(o?.exitQty) > 0)
                    .map(o => ({
                        price: Number(o.price),
                        quantity: Number(o.exitQty),
                    }));

                // Fallback: If user entered SL price but left qty blank, default qty to total position size
                if (splitStopLossOrders.length === 0) {
                    const fallbackPrice = Number(currentSlList[0]?.price) || Number(stop_loss_price) || 0;
                    if (fallbackPrice > 0 && totalSize > 0) {
                        splitStopLossOrders = [{
                            price: fallbackPrice,
                            quantity: totalSize,
                        }];
                    }
                }

                data.splitTakeProfitOrders = splitTakeProfitOrders;
                data.splitStopLossOrders = splitStopLossOrders;

                // data.tp_sl_mode = 'Split';
                data.tp_trigger_by = 'LastPrice';
                data.sl_trigger_by = 'LastPrice';

                if (splitTakeProfitOrders.length > 0) {
                    data.take_profit = splitTakeProfitOrders[0].price;
                }
                if (splitStopLossOrders.length > 0) {
                    data.stop_loss = splitStopLossOrders[0].price;
                }
            }

            if (modal_TS) {
                data.trailing_stop = trailing_stop === '' ? 0 : Number(trailing_stop)
                if (trailing_stop_price !== '') {
                    data.active_price = Number(trailing_stop_price)
                }
            }

            console.log('set-trading-stop payload data ======>', JSON.stringify(data, null, 2));

            const response = await axios({
                url: `${FutureUrl}set-trading-stop`,
                method: 'POST',
                data: data,
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });
            if (response.status === 200) {
                if (response.data.status == '1') {
                    posthog.capture('set trading stop successfully Futures', {
                        uid: uid,
                        properties: {
                            symbol: position_item?.symbol,
                            take_profit: take_profit_price === '' ? 0 : Number(take_profit_price),
                            stop_loss: stop_loss_price === '' ? 0 : Number(stop_loss_price),
                            qty: amountbuy,
                        }
                    })
                    setToast('Order placed successfully');
                    setAmountBuy('');
                    // setTake_profit_price('');
                    // setStop_loss_price('');
                    setPartial_pos_SL('');
                    setPartial_pos_TP('');
                    setPartial_pos_qty('');
                    setPartial_pos_SL_Limit('');
                    setPartial_pos_TP_Limit('');
                    setPartial_pos_SL_Roi('');
                    setPartial_pos_TP_Roi('');
                    Get_Balance(token);
                    Get_Positions(token);
                } else {
                    console.log('res-------', response.data.message)
                    posthog.capture('set trading stop failed Futures', {
                        uid: uid,
                        properties: {
                            symbol: position_item?.symbol,
                            take_profit: take_profit_price === '' ? 0 : Number(take_profit_price),
                            stop_loss: stop_loss_price === '' ? 0 : Number(stop_loss_price),
                            qty: amountbuy,
                            reason: response.data.message
                        }
                    })
                    setToast(response.data.message)
                }
            }

        } catch (error) {
            if (token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }

    useEffect(() => {
        if (isFocused) {
            setPriceBuy(Number(price_btc).toFixed(WebSocketUrl === '' ? price_decimal_btc : currenciesdata?.price_decimal));
            setAmountBuy('');
            if (amountbuy === '') {
                setAmountError('');
            }
        }
    }, [price_btc, isFocused]);

    const WebSocketUrlBtc = route?.params?.url;
    const [isNetworkConnected, setIsNetworkConnected] = useState(true);

    useEffect(() => {
        const handleNetworkChange = state => {
            setIsNetworkConnected(state.isConnected);
        };
        const unsubscribe = NetInfo.addEventListener(handleNetworkChange);
        return () => {
            unsubscribe();
        };
    }, []);

    const lastUpdateTime = useRef(0);

    //  useEffect(() => {
    //     if (isFocusedBtc) {
    //         const socket_btc_ticker = new WebSocket("wss://socket.bitzup.com/futures/public/ws/ ");
    //         const socket_btc_orderbook = new WebSocket("wss://socket.bitzup.com/futures/public/ws/ ");
    //         socket_btc_ticker.onopen = () => {
    //             console.log("Connected to backend WS");

    //             socket_btc_ticker.send(JSON.stringify({
    //                 action: "subscribe",
    //                 type: "ticker",
    //                 symbol: "BTCUSDT"
    //             }));

    //             const pingInterval = setInterval(() => {
    //                 socket_btc_ticker.send(JSON.stringify({ action: "ping" }));
    //             }, 5000);

    //             return () => clearInterval(pingInterval);
    //         };

    //         socket_btc_ticker.onmessage = (event) => {
    //             try {
    //                 const response = JSON.parse(event.data);

    //                 const newPrice = response?.lastPrice;
    //                 const fundingRate = response?.fundingRate;
    //                 const nextFundingTime = response?.nextFundingTime;
    //                 const openInterest = response?.openInterest;

    //                 if (fundingRate !== undefined) {
    //                     setFunding_rate(fundingRate);
    //                 }
    //                 if (nextFundingTime !== undefined) {
    //                     setNext_funding_time(nextFundingTime);
    //                 }
    //                 if (openInterest !== undefined) {
    //                     setOpen_interest(openInterest);
    //                 }
    //                 if (newPrice) {
    //                     const now = Date.now();
    //                     if (now - lastUpdateTime.current > 500) {
    //                         lastUpdateTime.current = now;
    //                         if (previousPrice.current !== null) {
    //                             if (newPrice > previousPrice.current) {
    //                                 setPriceColor(Theme === 'Dark' ? ColorPath.green : ColorPath.light_green);
    //                             } else if (newPrice < previousPrice.current) {
    //                                 setPriceColor(Theme === 'Dark' ? ColorPath.red : ColorPath.light_red);
    //                             }
    //                         }
    //                         previousPrice.current = newPrice;
    //                         setLastPrice(newPrice);
    //                         setTickerLoaderAgain(true);
    //                         if (!tickerLoaderAgain) setTickerLoader(false);
    //                     }

    //                 }
    //             } catch (error) {
    //                 console.log('Error parsing WebSocket message:', error);
    //             };
    //         };


    //         socket_btc_orderbook.onopen = () => {
    //             console.log("Connected to backend WS orderbook (action/type)");
    //             socket_btc_orderbook.send(JSON.stringify({
    //                 action: 'subscribe',
    //                 type: 'orderbook',
    //                 symbol: 'BTCUSDT',
    //             }));

    //             socket_btc_orderbook._ping = setInterval(() => {
    //                 socket_btc_orderbook.send(JSON.stringify({ action: 'ping' }));
    //             }, 5000);
    //         };
    //         socket_btc_orderbook.onmessage = (event) => {
    //             try {
    //                 const msg = JSON.parse(event.data);
    //                 if (msg.type == 'orderbook') {
    //                     const now = Date.now();
    //                     if (now - lastUpdateTime.current > 500) {
    //                         lastUpdateTime.current = now;
    //                         const asks = msg.data?.asks || [];
    //                         const bids = msg.data?.bids || [];

    //                         const convertedAsks = asks.slice(0, 10).map(item => [item[0], item[1]]);
    //                         const convertedBids = bids.slice(0, 10).map(item => [item[0], item[1]]);
    //                         setSocketAsk(convertedAsks);
    //                         setSocketBid(convertedBids);

    //                         setMaxVolumeAsk(
    //                             Math.max(...convertedAsks.map(v => parseFloat(v[1])))
    //                         );
    //                         setMaxVolumeBid(
    //                             Math.max(...convertedBids.map(v => parseFloat(v[1])))
    //                         );
    //                     }
    //                 }

    //             } catch (e) {
    //                 console.log("Invalid JSON (orderbook):", event.data);
    //             }
    //         };


    //         socket_btc_orderbook.onerror = err => console.log('Orderbook WS Error:', err?.message || err);
    //         socket_btc_orderbook.onclose = () => { console.log('Orderbook WS Closed'); clearInterval(socket_btc_orderbook._ping); };


    //         socket_btc_ticker.onerror = (err) => {
    //             console.log("WS Error:", err.message);
    //         };

    //         socket_btc_ticker.onclose = () => {
    //             console.log("WS Closed");
    //         };
    //         socket_btc_orderbook.onerror = (err) => {
    //             console.log("WS Error:", err.message);
    //         };

    //         socket_btc_orderbook.onclose = () => {
    //             console.log("WS Closed");
    //         };

    //         return () => {
    //             console.log('Closing WebSocket connection===>');
    //             socket_btc_ticker.close();
    //             socket_btc_orderbook.close();
    //         };
    //     }
    // },
    //     [isFocusedBtc, isNetworkConnected]);
    // wss://socket.bitzup.com/futures/public/ws/


    // useEffect(() => {
    //     if (isFocusedBtc) {
    //         const WebSocketUrlBtc = route?.params?.url;
    //         if (WebSocketUrlBtc) {
    //             var socketUrltickerbtc;
    //             var socketUrlOrderBookbtc;
    //             socketUrltickerbtc = new WebSocket(
    //                 'wss://socket.bitzup.com/futures/public/ws/',
    //             );

    //             socketUrltickerbtc.onerror = error => { };

    //             socketUrltickerbtc.onclose = event => { };

    //             socketUrlOrderBookbtc = new WebSocket(
    //                 'wss://socket.bitzup.com/futures/public/ws/',
    //             );

    //             socketUrlOrderBookbtc.onerror = error => { };

    //             socketUrlOrderBookbtc.onclose = event => { };

    //             return () => {
    //                 socketUrltickerbtc.close();
    //                 socketUrlOrderBookbtc.close();
    //             };
    //         } else {
    //             const RestApiTicker = async () => {
    //                 try {
    //                     const response = await axios({
    //                         url: `${FutureUrl}get-ticker?symbol=BTCUSDT`,
    //                         method: 'GET',
    //                         headers: {
    //                             Authorization: 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VybmFtZSI6ImV4YW1wbGVVc2VyIiwiaWF0IjoxNzM0OTUzMzQ4LCJleHAiOjE5MDc3NTMzNDh9.WqYXyqchIS2rfNoXoW8WwRxR-Y-j2MjRfK44vbszKY8',
    //                             'Content-Type': 'application/json',
    //                         },
    //                     });
    //                     if (response.status === 200) {
    //                         if (response.data.status == '1') {
    //                             setLastPrice(response.data.data.last_price);
    //                             setPrice_btc(response.data.data.last_price);
    //                             setTickerLoader(false);
    //                             setTickerLoaderAgain(true);
    //                             setFunding_rate(response.data.data.funding_rate);
    //                             setNext_funding_time(response.data.data.next_funding_time);
    //                             setOpen_interest(response.data.data.open_interest);
    //                         }
    //                     }
    //                 } catch (error) {
    //                     setTickerLoader(false);
    //                 }
    //             };
    //             RestApiTicker();
    //             const RestApiOrderBook = async () => {
    //                 try {
    //                     const response = await axios({
    //                         url: `${FutureUrl}get-order-book?symbol=BTCUSDT&limit=10`,
    //                         method: 'GET',
    //                         headers: {
    //                             Authorization: 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VybmFtZSI6ImV4YW1wbGVVc2VyIiwiaWF0IjoxNzM0OTUzMzQ4LCJleHAiOjE5MDc3NTMzNDh9.WqYXyqchIS2rfNoXoW8WwRxR-Y-j2MjRfK44vbszKY8',
    //                             'Content-Type': 'application/json',
    //                         },
    //                     });
    //                     if (response.status === 200) {
    //                         if (response.data.status == '1') {
    //                             setSocketBid(response.data.data.b);
    //                             setSocketAsk(response.data.data.a);
    //                             setMaxVolumeAsk(Math.max(...response.data.data.a.map(item => parseFloat(item[1]))));
    //                             setMaxVolumeBid(Math.max(...response.data.data.b.map(item => parseFloat(item[1]))));
    //                             setSocketLoaderOrder(false);
    //                             setLoaderAgain(true);
    //                         }
    //                     }

    //                 } catch (error) {
    //                     setSocketLoaderOrder(false);
    //                 }
    //             };
    //             RestApiOrderBook();

    //             let wsTickerBybitBtc;
    //             let wsOrderbookBybitBtc;

    //             if (!loaderAgain) {
    //                 setSocketLoaderOrder(true);
    //             }
    //             if (!tickerLoaderAgain) {
    //                 setTickerLoader(true);
    //             }

    //             wsTickerBybitBtc = new WebSocket('wss://stream.bybit.com/v5/public/linear');
    //             wsTickerBybitBtc.onopen = () => {
    //                 wsTickerBybitBtc.send(
    //                     JSON.stringify({
    //                         op: 'subscribe',
    //                         args: ['tickers.BTCUSDT'],
    //                     }),
    //                 );
    //             };

    //             wsTickerBybitBtc.onmessage = event => {
    //                 try {
    //                     const response = JSON.parse(event.data);

    //                     if (response?.topic?.includes("tickers")) {
    //                         const data = response?.data;
    //                         if (response.type === "snapshot") {
    //                             setLastPrice(data.lastPrice);
    //                             setMark_price(data.markPrice);
    //                             setFunding_rate(data.fundingRate);
    //                             setOpen_interest(data.openInterest);
    //                             setNext_funding_time(data.nextFundingTime);
    //                             previousPrice.current = data.lastPrice;
    //                         }

    //                         if (response.type === "delta") {
    //                             const now = Date.now();
    //                             if (now - lastUpdateTime.current > 400) {
    //                                 lastUpdateTime.current = now;
    //                                 if (data.lastPrice) {
    //                                     if (previousPrice.current !== null) {
    //                                         if (data.lastPrice > previousPrice.current) {
    //                                             setPriceColor(Theme === 'Dark' ? ColorPath.green : ColorPath.light_green);
    //                                         } else if (data.lastPrice < previousPrice.current) {
    //                                             setPriceColor(Theme === 'Dark' ? ColorPath.red : ColorPath.light_red);
    //                                         }
    //                                     }
    //                                     previousPrice.current = data.lastPrice;
    //                                     setLastPrice(data.lastPrice);
    //                                 }

    //                                 if (data.price24hPcnt) setOpen_interest(data.openInterest);
    //                                 if (data.turnover24h) setFunding_rate(data.fundingRate);
    //                                 if (data.markPrice) setMark_price(data.markPrice);
    //                                 if (data.nextFundingTime) setNext_funding_time(data.nextFundingTime);
    //                             }
    //                         }

    //                         setTickerLoader(false);
    //                     }
    //                 } catch (error) {
    //                 }
    //             };


    //             wsTickerBybitBtc.onerror = (error) => {
    //             };

    //             wsTickerBybitBtc.onclose = () => {
    //             };

    //             wsOrderbookBybitBtc = new WebSocket('wss://stream.bybit.com/v5/public/linear');

    //             const mergeOrderBook = (currentBook, updates, isBid) => {
    //                 const bookMap = new Map(currentBook.map(([p, s]) => [p, s]));
    //                 updates.forEach(([price, size]) => {
    //                     if (Number(size) === 0) {
    //                         bookMap.delete(price);
    //                     } else {
    //                         bookMap.set(price, size);
    //                     }
    //                 });

    //                 const merged = Array.from(bookMap.entries());

    //                 merged.sort((a, b) =>
    //                     isBid
    //                         ? Number(b[0]) - Number(a[0])
    //                         : Number(a[0]) - Number(b[0])
    //                 );

    //                 return merged.slice(0, 10);
    //             };
    //             wsOrderbookBybitBtc.onopen = () => {
    //                 wsOrderbookBybitBtc.send(JSON.stringify({
    //                     op: 'subscribe',
    //                     args: ['orderbook.50.BTCUSDT'],
    //                 }));
    //             };
    //             wsOrderbookBybitBtc.onmessage = (event) => {
    //                 if (!loaderAgain)
    //                     setSocketLoaderOrder(false);
    //                 const message = JSON.parse(event.data);
    //                 const { topic, type, data } = message;
    //                 if (topic === 'orderbook.50.BTCUSDT') {
    //                     const now = Date.now();
    //                     if (now - lastUpdateTime.current > 400) {
    //                         lastUpdateTime.current = now;
    //                         if (type === 'snapshot') {
    //                             setLoaderAgain(true);
    //                             const { a: asks, b: bids } = data;
    //                             setSocketAsk(asks.slice(0, 10) || []);
    //                             setSocketBid(bids.slice(0, 10) || []);
    //                         }

    //                         if (type === 'delta') {
    //                             const { a: askUpdates, b: bidUpdates } = data;
    //                             if (bidUpdates?.length > 0) {
    //                                 setSocketBid((prev) => mergeOrderBook(prev, bidUpdates, true));
    //                                 setMaxVolumeBid(Math.max(...bidUpdates.map(item => parseFloat(item[1]))));
    //                             } if (askUpdates?.length > 0) {
    //                                 setSocketAsk((prev) => mergeOrderBook(prev, askUpdates, false));
    //                                 setMaxVolumeAsk(Math.max(...askUpdates.map(item => parseFloat(item[1]))));
    //                             }
    //                         }
    //                     }
    //                 }
    //             };
    //             wsOrderbookBybitBtc.onerror = error => {
    //             };
    //             wsOrderbookBybitBtc.onclose = () => {
    //             };

    //             return () => {
    //                 if (wsOrderbookBybitBtc) wsOrderbookBybitBtc.close();
    //                 if (wsTickerBybitBtc) wsTickerBybitBtc.close();
    //             };
    //         }
    //     }
    // }, [isFocusedBtc, isNetworkConnected]);


    // useEffect(() => {
    //     if (socketFocused) {
    //         const WebSocketUrl = route?.params?.url;
    //         const buyerror = route?.params?.buyerror;

    //         if (buyerror === 'BUY') {
    //             if (WebSocketUrl === '') {
    //                 navigation.navigate('BottomTab');
    //             } else {
    //                 let wsTickerBybit;
    //                 let wsOrderbookBybit;

    //                 if (!loaderAgain) {
    //                     setSocketLoaderOrder(true);
    //                 }
    //                 if (!tickerLoaderAgain) {
    //                     setTickerLoader(true);
    //                 }
    //                 const RestApiTicker = async () => {
    //                     try {
    //                         const response = await axios({
    //                             url: `${FutureUrl}get-ticker?symbol=${currenciesdata?.symbol}`,
    //                             method: 'GET',
    //                             headers: {
    //                                 Authorization: 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VybmFtZSI6ImV4YW1wbGVVc2VyIiwiaWF0IjoxNzM0OTUzMzQ4LCJleHAiOjE5MDc3NTMzNDh9.WqYXyqchIS2rfNoXoW8WwRxR-Y-j2MjRfK44vbszKY8',
    //                                 'Content-Type': 'application/json',
    //                             },
    //                         });
    //                         if (response.status === 200) {
    //                             if (response.data.status == '1') {
    //                                 setLastPrice(response.data.data.last_price);
    //                                 setPrice_btc(response.data.data.last_price);
    //                                 setTickerLoader(false);
    //                                 setTickerLoaderAgain(true);
    //                                 setFunding_rate(response.data.data.funding_rate);
    //                                 setNext_funding_time(response.data.data.next_funding_time);
    //                                 setOpen_interest(response.data.data.open_interest);
    //                             }
    //                         }
    //                     } catch (error) {
    //                     }
    //                 };
    //                 RestApiTicker();
    //                 const RestApiOrderBook = async () => {
    //                     try {
    //                         const response = await axios({
    //                             url: `${FutureUrl}get-order-book?symbol=${currenciesdata?.symbol}&limit=10`,
    //                             method: 'GET',
    //                             headers: {
    //                                 Authorization: 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VybmFtZSI6ImV4YW1wbGVVc2VyIiwiaWF0IjoxNzM0OTUzMzQ4LCJleHAiOjE5MDc3NTMzNDh9.WqYXyqchIS2rfNoXoW8WwRxR-Y-j2MjRfK44vbszKY8',
    //                                 'Content-Type': 'application/json',
    //                             },
    //                         });
    //                         if (response.status === 200) {
    //                             if (response.data.status == '1') {
    //                                 setSocketBid(response.data.data.b);
    //                                 setSocketAsk(response.data.data.a);
    //                                 setMaxVolumeAsk(Math.max(...response.data.data.a.map(item => parseFloat(item[1]))));
    //                                 setMaxVolumeBid(Math.max(...response.data.data.b.map(item => parseFloat(item[1]))));
    //                                 setSocketLoaderOrder(false);
    //                                 setLoaderAgain(true);
    //                             }
    //                         }
    //                     } catch (error) {
    //                         setLoaderAgain(false);
    //                     }
    //                 };
    //                 RestApiOrderBook();


    //                 if (!loaderAgain) {
    //                     setSocketLoaderOrder(true);
    //                 }
    //                 if (!tickerLoaderAgain) {
    //                     setTickerLoader(true);
    //                 }

    //                 wsOrderbookBybit = new WebSocket('wss://stream.bybit.com/v5/public/linear');

    //                 const mergeOrderBook = (currentBook, updates, isBid) => {
    //                     const bookMap = new Map(currentBook.map(([p, s]) => [p, s]));
    //                     updates.forEach(([price, size]) => {
    //                         if (Number(size) === 0) {
    //                             bookMap.delete(price);
    //                         } else {
    //                             bookMap.set(price, size);
    //                         }
    //                     });

    //                     const merged = Array.from(bookMap.entries());

    //                     merged.sort((a, b) =>
    //                         isBid
    //                             ? Number(b[0]) - Number(a[0])
    //                             : Number(a[0]) - Number(b[0])
    //                     );

    //                     return merged.slice(0, 10);
    //                 };
    //                 wsOrderbookBybit.onopen = () => {
    //                     wsOrderbookBybit.send(JSON.stringify({
    //                         op: 'subscribe',
    //                         args: [`orderbook.50.${currenciesdata?.symbol.toUpperCase()}`],
    //                     }));
    //                 };
    //                 wsOrderbookBybit.onmessage = (event) => {
    //                     if (!loaderAgain)
    //                         setSocketLoaderOrder(false);
    //                     const message = JSON.parse(event.data);
    //                     const { topic, type, data } = message;
    //                     if (topic === `orderbook.50.${currenciesdata?.symbol.toUpperCase()}`) {
    //                         const now = Date.now();
    //                         if (now - lastUpdateTime.current > 400) {
    //                             lastUpdateTime.current = now;
    //                             if (type === 'snapshot') {
    //                                 setLoaderAgain(true);
    //                                 const { a: asks, b: bids } = data;
    //                                 setSocketAsk(asks.slice(0, 10) || []);
    //                                 setSocketBid(bids.slice(0, 10) || []);
    //                             }

    //                             if (type === 'delta') {
    //                                 const { a: askUpdates, b: bidUpdates } = data;
    //                                 if (bidUpdates?.length > 0) {
    //                                     setSocketBid((prev) => mergeOrderBook(prev, bidUpdates, true));
    //                                     setMaxVolumeBid(Math.max(...bidUpdates.map(item => parseFloat(item[1]))));
    //                                 } if (askUpdates?.length > 0) {
    //                                     setSocketAsk((prev) => mergeOrderBook(prev, askUpdates, false));
    //                                     setMaxVolumeAsk(Math.max(...askUpdates.map(item => parseFloat(item[1]))));
    //                                 }
    //                             }
    //                         }
    //                     }
    //                 };

    //                 wsOrderbookBybit.onerror = (error) => {
    //                 };

    //                 wsOrderbookBybit.onclose = () => {
    //                 };

    //                 wsTickerBybit = new WebSocket('wss://stream.bybit.com/v5/public/linear');

    //                 wsTickerBybit.onopen = () => {
    //                     wsTickerBybit.send(
    //                         JSON.stringify({
    //                             op: 'subscribe',
    //                             args: [`tickers.${(currenciesdata?.symbol).toUpperCase()}`], // e.g., tickers.BTCUSDT
    //                         }),
    //                     );
    //                 };

    //                 wsTickerBybit.onmessage = event => {
    //                     try {
    //                         const response = JSON.parse(event.data);
    //                         if (response?.topic?.includes("tickers")) {
    //                             const data = response?.data;
    //                             if (response.type === "snapshot") {
    //                                 setLastPrice(data.lastPrice);
    //                                 setMark_price(data.markPrice);
    //                                 setFunding_rate(data.fundingRate);
    //                                 setOpen_interest(data.openInterest);
    //                                 setNext_funding_time(data.nextFundingTime);
    //                                 previousPrice.current = data.lastPrice;
    //                             }

    //                             if (response.type === "delta") {
    //                                 const now = Date.now();
    //                                 if (now - lastUpdateTime.current > 400) {
    //                                     lastUpdateTime.current = now;
    //                                     if (data.lastPrice) {
    //                                         if (previousPrice.current !== null) {
    //                                             if (data.lastPrice > previousPrice.current) {
    //                                                 setPriceColor(Theme === 'Dark' ? ColorPath.green : ColorPath.light_green);
    //                                             } else if (data.lastPrice < previousPrice.current) {
    //                                                 setPriceColor(Theme === 'Dark' ? ColorPath.red : ColorPath.light_red);
    //                                             }
    //                                         }
    //                                         previousPrice.current = data.lastPrice;
    //                                         setLastPrice(data.lastPrice);
    //                                     }

    //                                     if (data.price24hPcnt) setOpen_interest(data.openInterest);
    //                                     if (data.turnover24h) setFunding_rate(data.fundingRate);
    //                                     if (data.markPrice) setMark_price(data.markPrice);
    //                                     if (data.nextFundingTime) setNext_funding_time(data.nextFundingTime);
    //                                 }
    //                             }

    //                             setTickerLoader(false);
    //                         }
    //                     } catch (error) {
    //                     }
    //                 };

    //                 wsTickerBybit.onerror = error => { };
    //                 wsTickerBybit.onclose = () => {
    //                 };

    //                 return () => {
    //                     if (wsOrderbookBybit) wsOrderbookBybit.close();
    //                     if (wsTickerBybit) wsTickerBybit.close();
    //                 };
    //             }

    //         }
    //     }
    // }, [socketFocused, isNetworkConnected,]);


    const wsOrderbookBybitBtc = useRef(null);
    const wsTickerBybitBtc = useRef(null);

    const safeSend = (ws, data) => {
        if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(data));
        }
    };

    useEffect(() => {
        const WebSocketUrlBtc = route?.params?.url;
        if (WebSocketUrlBtc) {
            var socketUrltickerbtc;
            var socketUrlOrderBookbtc;
            socketUrltickerbtc = new WebSocket(
                'wss://socket.bitzup.com/futures/public/ws/',
            );

            socketUrltickerbtc.onerror = error => { };

            socketUrltickerbtc.onclose = event => { };

            socketUrlOrderBookbtc = new WebSocket(
                'wss://socket.bitzup.com/futures/public/ws/',
            );

            socketUrlOrderBookbtc.onerror = error => { };

            socketUrlOrderBookbtc.onclose = event => { };

            return () => {
                socketUrltickerbtc.close();
                socketUrlOrderBookbtc.close();
            };
        } else {
            const RestApiTicker = async () => {
                try {
                    const response = await axios.get(
                        `${FutureUrl}get-ticker?symbol=BTCUSDT`
                    );
                    if (response?.data?.status == "1") {
                        const d = response.data.data;
                        setLastPrice(d.last_price);
                        setPrice_btc(d.last_price);
                        setFunding_rate(d.funding_rate);
                        setNext_funding_time(d.next_funding_time);
                        setOpen_interest(d.open_interest);
                        setMark_price(d.mark_price);
                        setTickerLoader(false);
                        setTickerLoaderAgain(true);
                    }
                } catch {
                    setTickerLoader(false);
                }
            };

            const RestApiOrderBook = async () => {
                try {
                    const response = await axios.get(
                        `${FutureUrl}get-order-book?symbol=BTCUSDT&limit=10`
                    );
                    if (response?.data?.status == "1") {
                        setSocketBid(response.data.data.b);
                        setSocketAsk(response.data.data.a);
                        setMaxVolumeAsk(Math.max(...response.data.data.a.map(i => +i[1])));
                        setMaxVolumeBid(Math.max(...response.data.data.b.map(i => +i[1])));
                        setSocketLoaderOrder(false);
                        setLoaderAgain(true);
                    }
                } catch {
                    setSocketLoaderOrder(false);
                }
            };

            RestApiTicker();
            RestApiOrderBook();

            const connectOrderBookSocket = () => {
                wsOrderbookBybitBtc.current = new WebSocket(
                    "wss://socket.bitzup.com/futures/public/ws/"
                );

                wsOrderbookBybitBtc.current.onopen = () => {
                    safeSend(wsOrderbookBybitBtc.current, {
                        action: "subscribe",
                        type: "orderbook",
                        symbol: "BTCUSDT",
                    });

                    wsOrderbookBybitBtc.current._ping = setInterval(() => {
                        safeSend(wsOrderbookBybitBtc.current, { action: "ping" });
                    }, 5000);
                };

                // wsOrderbookBybitBtc.current.onmessage = e => {
                //     try {
                //         const msg = JSON.parse(e.data);
                //         if (msg.type === "orderbook") {
                //             const now = Date.now();
                //             if (now - lastUpdateTime.current > 500) {
                //                 lastUpdateTime.current = now;
                //                 const asks = msg.data.asks.slice(0, 10);
                //                 const bids = msg.data.bids.slice(0, 10);

                //                 setSocketAsk(asks.reverse());
                //                 setSocketBid(bids);
                //                 setMaxVolumeAsk(Math.max(...asks.map(i => +i[1])));
                //                 setMaxVolumeBid(Math.max(...bids.map(i => +i[1])));
                //             }
                //         }
                //     } catch { }
                // };

                wsOrderbookBybitBtc.current.onclose = () => {
                    clearInterval(wsOrderbookBybitBtc.current?._ping);
                };
            };

            const connectTickerSocket = () => {
                wsTickerBybitBtc.current = new WebSocket(
                    "wss://socket.bitzup.com/futures/public/ws/"
                );

                wsTickerBybitBtc.current.onopen = () => {
                    safeSend(wsTickerBybitBtc.current, {
                        action: "subscribe",
                        type: "ticker",
                        symbol: "BTCUSDT",
                    });

                    wsTickerBybitBtc.current._ping = setInterval(() => {
                        safeSend(wsTickerBybitBtc.current, { action: "ping" });
                    }, 5000);
                };

                // wsTickerBybitBtc.current.onmessage = e => {
                //     try {
                //         const r = JSON.parse(e.data);
                //         const price = r?.data?.lastPrice;
                //         if (price) {
                //             if (previousPrice.current !== null) {
                //                 setPriceColor(
                //                     price > previousPrice.current
                //                         ? (Theme === 'Dark' ? ColorPath.green : ColorPath.light_green)
                //                         : (Theme === 'Dark' ? ColorPath.red : ColorPath.light_red)
                //                 );
                //             }
                //             previousPrice.current = price;
                //             setLastPrice(price);
                //             setTickerLoader(false);
                //         }

                //         r?.data?.fundingRate && setFunding_rate(r.data.fundingRate);
                //         r?.data?.nextFundingTime && setNext_funding_time(r.data.nextFundingTime);
                //         r?.data?.openInterest && setOpen_interest(r.data.openInterest);
                //         r?.data?.markPrice && setMark_price(r.data.markPrice);
                //     } catch { }
                // };

                wsTickerBybitBtc.current.onclose = () => {
                    clearInterval(wsTickerBybitBtc.current?._ping);
                };
            };

            const connectSockets = () => {
                connectOrderBookSocket();
                connectTickerSocket();
            };

            const disconnectSockets = () => {
                clearInterval(wsOrderbookBybitBtc.current?._ping);
                clearInterval(wsTickerBybitBtc.current?._ping);
                wsOrderbookBybitBtc.current?.close();
                wsTickerBybitBtc.current?.close();
            };

            connectSockets();
            const sub = AppState.addEventListener("change", nextState => {
                if (
                    appState.current === "active" &&
                    (nextState === "background" || nextState === "inactive")
                ) {
                    disconnectSockets();
                }

                if (
                    (appState.current === "background" ||
                        appState.current === "inactive") &&
                    nextState === "active"
                ) {
                    connectSockets();
                }

                appState.current = nextState;
            });

            return () => {
                disconnectSockets();
                sub.remove();
            };
        }
    }, [isFocusedBtc, isNetworkConnected]);


    useEffect(() => {
        if (!socketFocused) return;

        const WebSocketUrl = route?.params?.url;
        const buyerror = route?.params?.buyerror;

        if (buyerror !== 'BUY') return;

        if (WebSocketUrl === '') {
            navigation.navigate('BottomTab');
            return;
        }

        const connectOrderbook = () => {
            wsOrderbookRef.current = new WebSocket(
                'wss://socket.bitzup.com/futures/public/ws/'
            );

            wsOrderbookRef.current.onopen = () => {
                wsOrderbookRef.current.send(JSON.stringify({
                    action: 'subscribe',
                    type: 'orderbook',
                    symbol: currenciesdata?.symbol,
                }));

                pingOrderbookRef.current = setInterval(() => {
                    wsOrderbookRef.current?.send(JSON.stringify({ action: 'ping' }));
                }, 5000);
            };

            wsOrderbookRef.current.onmessage = (event) => {
                try {
                    const msg = JSON.parse(event.data);
                    if (msg.type === 'orderbook') {
                        const now = Date.now();
                        if (now - lastUpdateTime.current > 500) {
                            lastUpdateTime.current = now;

                            const asks = msg?.data?.asks || [];
                            const bids = msg?.data?.bids || [];

                            const convertedAsks = asks.slice(0, 10).map(i => [i[0], i[1]]);
                            const convertedBids = bids.slice(0, 10).map(i => [i[0], i[1]]);

                            setSocketAsk(convertedAsks.reverse());
                            setSocketBid(convertedBids);
                            setMaxVolumeAsk(Math.max(...convertedAsks.map(v => +v[1])));
                            setMaxVolumeBid(Math.max(...convertedBids.map(v => +v[1])));
                        }
                    }
                } catch { }
            };

            wsOrderbookRef.current.onclose = () => {
                clearInterval(pingOrderbookRef.current);
            };
        };

        const connectTicker = () => {
            wsTickerRef.current = new WebSocket(
                'wss://socket.bitzup.com/futures/public/ws/'
            );

            wsTickerRef.current.onopen = () => {
                wsTickerRef.current.send(JSON.stringify({
                    action: "subscribe",
                    type: "ticker",
                    symbol: currenciesdata?.symbol
                }));

                pingTickerRef.current = setInterval(() => {
                    wsTickerRef.current?.send(JSON.stringify({ action: "ping" }));
                }, 5000);
            };

            wsTickerRef.current.onmessage = (event) => {
                try {
                    const res = JSON.parse(event.data);
                    const newPrice = res?.data?.lastPrice;

                    res?.data?.fundingRate !== undefined && setFunding_rate(res.data.fundingRate);
                    res?.data?.nextFundingTime !== undefined && setNext_funding_time(res.data.nextFundingTime);
                    res?.data?.openInterest !== undefined && setOpen_interest(res.data.openInterest);
                    res?.data?.markPrice !== undefined && setMark_price(res.data.markPrice);

                    if (newPrice) {
                        if (previousPrice.current !== null) {
                            setPriceColor(
                                newPrice > previousPrice.current
                                    ? (Theme === 'Dark' ? ColorPath.green : ColorPath.light_green)
                                    : (Theme === 'Dark' ? ColorPath.red : ColorPath.light_red)
                            );
                        }
                        previousPrice.current = newPrice;
                        setLastPrice(newPrice);
                    }
                } catch { }
            };

            wsTickerRef.current.onclose = () => {
                clearInterval(pingTickerRef.current);
            };
        };

        const disconnectSockets = () => {
            clearInterval(pingOrderbookRef.current);
            clearInterval(pingTickerRef.current);
            wsOrderbookRef.current?.close();
            wsTickerRef.current?.close();
        };

        const reconnectSockets = () => {
            disconnectSockets();
            connectOrderbook();
            connectTicker();
        };

        const RestApiTicker = async () => {
            try {
                const response = await axios.get(
                    `${FutureUrl}get-ticker?symbol=${currenciesdata?.symbol}`,
                    { headers: { Authorization: 'Bearer' } }
                );
                if (response.data.status === '1') {
                    const d = response.data.data;
                    setPrice_btc(d.last_price);
                    setLastPrice(d.last_price);
                    setFunding_rate(d.funding_rate);
                    setNext_funding_time(d.next_funding_time);
                    setOpen_interest(d.open_interest);
                    setMark_price(d.mark_price);
                }
            } catch { }
        };

        const RestApiOrderBook = async () => {
            try {
                const response = await axios.get(
                    `${FutureUrl}get-order-book?symbol=${currenciesdata?.symbol}&limit=10`,
                    { headers: { Authorization: 'Bearer' } }
                );
                if (response.data.status === '1') {
                    setSocketBid(response.data.data.b);
                    setSocketAsk(response.data.data.a);
                }
            } catch { }
        };

        RestApiTicker();
        RestApiOrderBook();

        connectOrderbook();
        connectTicker();

        const subscription = AppState.addEventListener('change', nextState => {
            if (
                appState.current === 'active' &&
                (nextState === 'background' || nextState === 'inactive')
            ) {
                disconnectSockets();
            }

            if (
                (appState.current === 'background' || appState.current === 'inactive') &&
                nextState === 'active'
            ) {
                reconnectSockets();
            }

            appState.current = nextState;
        });

        return () => {
            disconnectSockets();
            subscription.remove();
        };

    }, [socketFocused, isNetworkConnected]);


    const recalculateCostsAndValues = (qtyText = amountbuy, priceText = pricebuy) => {
        const qtyDecimal = WebSocketUrl === '' ? Number(qty_decimal_btc) : Number(currenciesdata?.quantity_decimal ?? currenciesdata?.qty_decimal) || 0;
        const currSymbol = WebSocketUrl === '' ? 'BTCUSDT' : currenciesdata?.symbol;
        const position_item = position.find(item => item.symbol === currSymbol);

        const currentPrice = Number(lastPrice) > 0 ? Number(lastPrice) : Number(priceText);
        const priceBuy = currentPrice;
        const priceSell = currentPrice;

        const buyLev = positionModeType === 'Hedge' ? Leverage_value_Long : Leverage_value;
        const sellLev = positionModeType === 'Hedge' ? Leverage_value_Short : Leverage_value;

        const calcBuyCost = (q, p) => {
            const im = (q * p) / buyLev;
            const feeOpen = q * p * takerFeeRate;
            const feeClose = q * p * (1 - 1 / buyLev) * takerFeeRate;
            return im + feeOpen + feeClose;
        };

        const calcSellCost = (q, p) => {
            const im = (q * p) / sellLev;
            const feeOpen = q * p * takerFeeRate;
            const feeClose = q * p * (1 + 1 / sellLev) * takerFeeRate;
            return im + feeOpen + feeClose;
        };

        let qtyBuy = 0;
        let qtySell = 0;

        if (selectData_usdt === 'USDT') {
            const usdtAmt = Number(qtyText);
            if (usdtAmt > 0) {
                if (priceBuy > 0) {
                    qtyBuy = floorToDecimals(usdtAmt / priceBuy, qtyDecimal);
                }
                if (priceSell > 0) {
                    qtySell = floorToDecimals(usdtAmt / priceSell, qtyDecimal);
                }
            }
        } else {
            qtyBuy = floorToDecimals(Number(qtyText), qtyDecimal);
            qtySell = qtyBuy;
        }

        let maxQtyBuy = 0;
        let maxQtySell = 0;

        if (positionModeType === 'Hedge') {
            maxQtyBuy = floorToDecimals(max_qty_long, qtyDecimal);
            maxQtySell = floorToDecimals(max_qty_short, qtyDecimal);
        } else {
            const maxQtyOw = floorToDecimals(max_qty_ow, qtyDecimal);
            maxQtyBuy = maxQtyOw;
            maxQtySell = maxQtyOw;
        }

        // qtyBuy = Math.min(qtyBuy, maxQtyBuy);
        // qtySell = Math.min(qtySell, maxQtySell);

        // Set Values
        if (selectData_usdt === 'USDT') {
            setBuyValue(qtyBuy);
            setSellValue(qtySell);
        } else {
            setBuyValue(qtyBuy * priceBuy);
            setSellValue(qtySell * priceSell);
        }

        if (qtyText === '' || parseFloat(qtyText) <= 0 || priceText === '' || parseFloat(priceText) <= 0) {
            setBuyCost(0);
            setSellCost(0);
            return;
        }

        if (currSymbol === position_item?.symbol) {
            if (position_item.side === 'Buy') {
                const bCost = calcBuyCost(qtyBuy, priceBuy > priceSell ? priceSell : priceBuy);
                setBuyCost(bCost);

                if (qtySell <= position_item.qty) {
                    setSellCost(0);
                } else {
                    const extraQty = qtySell - position_item.qty;
                    const sCost = calcSellCost(extraQty, priceBuy > priceSell ? priceBuy : priceSell);
                    setSellCost(sCost);
                }
            } else {
                const sCost = calcSellCost(qtySell, priceBuy > priceSell ? priceBuy : priceSell);
                setSellCost(sCost);

                if (qtyBuy <= position_item.qty) {
                    setBuyCost(0);
                } else {
                    const extraQty = qtyBuy - position_item.qty;
                    const bCost = calcBuyCost(extraQty, priceBuy > priceSell ? priceSell : priceBuy);
                    setBuyCost(bCost);
                }
            }
        } else {
            if (priceBuy > priceSell) {
                setBuyCost(calcBuyCost(qtyBuy, priceSell));
                setSellCost(calcSellCost(qtySell, priceBuy));
            } else {
                setBuyCost(calcBuyCost(qtyBuy, priceBuy));
                setSellCost(calcSellCost(qtySell, priceSell));
            }
        }
    };

    const handlePriceChange = text => {
        const RedexPrice = /^\d*\.?\d*$/;
        if (!RedexPrice.test(text)) return;
        setPriceBuy(text);
        recalculateCostsAndValues(amountbuy, text);
        setShowResult(false);
        setShowResultSell(false);
    };
    const MaxLengthPrice = () => {
        if (WebSocketUrlBtc) {
            if (pricebuy.includes('.')) {
                return pricebuy.split('.')[0].length + parseFloat(currenciesdata?.price_decimal) + 1;
            }
        } else {
            if (pricebuy.includes('.')) {
                return pricebuy.split('.')[0].length + parseFloat(price_decimal_btc) + 1;
            }
        }
        return;
    };

    const handleStopPriceChange = text => {
        const RedexPrice = /^\d*\.?\d*$/;
        if (!RedexPrice.test(text)) return;
        setStopPrice(text);
    };

    const MaxLengthStopPrice = () => {
        const dec = WebSocketUrlBtc ? parseFloat(currenciesdata?.price_decimal || 2) : parseFloat(price_decimal_btc || 2);
        if (stopPrice.includes('.')) {
            return stopPrice.split('.')[0].length + dec + 1;
        }
        return;
    };

    const PartialPosition_quantity = () => {
        if (modal_TP) {
            if (partial_pos_qty.includes('.')) {
                return partial_pos_qty.split('.')[0].length + parseFloat(position_item?.qty_decimal) + 1;
            }
        }
        // if (WebSocketUrlBtc) {
        //     if (partial_pos_qty.includes('.')) {
        //         return partial_pos_qty.split('.')[0].length + parseFloat(currenciesdata?.qty_decimal) + 1;
        //     }
        // } else {
        //     if (partial_pos_qty.includes('.')) {
        //         return partial_pos_qty.split('.')[0].length + parseFloat(qty_decimal_btc) + 1;
        //     }
        // }
        return;
    };

    const handleAmountPartialPosition = (text) => {
        const RedexPrice = /^\d*\.?\d*$/;
        if (RedexPrice.test(text)) {
            setPartial_pos_qty(text);
        }
    };

    const MaxLengthAmt = () => {
        const decimals = selectData_usdt === 'USDT'
            ? (WebSocketUrl === '' ? Number(totprice_amut_decimal_BTC) : Number(totprice_amut_decimal))
            : (WebSocketUrl === '' ? Number(qty_decimal_btc) : Number(currenciesdata?.quantity_decimal ?? currenciesdata?.qty_decimal) || 0);

        const finalDecimals = isNaN(decimals) ? 4 : decimals;

        if (amountbuy.includes('.')) {
            return amountbuy.split('.')[0].length + finalDecimals + 1;
        }
    };

    const safeQtyStep = qty_step && Number(qty_step) > 0 ? Number(qty_step) : 1;
    const safeLastPrice = Number(price_btc) || 1;
    const safeLeverage = Leverage_value || 1;
    const safeBalance = Number(balance) || 0;
    const takerFeeRate = 0.00055;

    // const m_lev = 1 / safeLeverage;
    // const m_fees = 2 * takerFeeRate
    // const m_lev_fees = takerFeeRate / (safeLeverage)
    // const total_max = m_lev + m_fees - m_lev_fees
    // const price_total = lastPrice * (total_max)
    // const max_qty_1 = safeBalance / price_total

    const isMarketLike = selectData == 'Market' || selectData == 'Stop Market';
    const max_est_price = isMarketLike
        ? Number(lastPrice) : (Number(pricebuy) > Number(lastPrice) ? Number(pricebuy) : Number(lastPrice));

    // Leverage values
    const safeLeverageLong = Leverage_value_Long || 1;
    const safeLeverageShort = Leverage_value_Short || 1;
    const safeLeverageOneWay = Leverage_value || 1;

    // 1. Long Side Max Quantity
    const m_lev_long = 1 / safeLeverageLong;
    const m_fees_long = 2 * takerFeeRate;
    const m_lev_fees_long = takerFeeRate / safeLeverageLong;
    const total_max_long = m_lev_long + m_fees_long - m_lev_fees_long;
    const price_total_long = max_est_price * total_max_long;
    const max_qty_long = price_total_long > 0 ? safeBalance / price_total_long : 0;
    const max_usdt_long = max_qty_long * max_est_price;

    // 2. Short Side Max Quantity
    const m_lev_short = 1 / safeLeverageShort;
    const m_fees_short = 2 * takerFeeRate;
    const m_lev_fees_short = takerFeeRate / safeLeverageShort;
    const total_max_short = m_lev_short + m_fees_short - m_lev_fees_short;
    const price_total_short = max_est_price * total_max_short;
    const max_qty_short = price_total_short > 0 ? safeBalance / price_total_short : 0;
    const max_usdt_short = max_qty_short * max_est_price;

    // 3. One-Way Max Quantity
    const m_lev_ow = 1 / safeLeverageOneWay;
    const m_fees_ow = 2 * takerFeeRate;
    const m_lev_fees_ow = takerFeeRate / safeLeverageOneWay;
    const total_max_ow = m_lev_ow + m_fees_ow - m_lev_fees_ow;
    const price_total_ow = max_est_price * total_max_ow;
    const max_qty_ow = price_total_ow > 0 ? safeBalance / price_total_ow : 0;
    const max_usdt_ow = max_qty_ow * max_est_price;

    // Final Max Quantity and Max USDT based on Mode
    let final_max_qty = max_qty_ow;
    let final_max_usdt = max_usdt_ow;

    if (positionModeType === 'Hedge') {
        final_max_qty = Math.max(max_qty_long, max_qty_short);
        final_max_usdt = Math.max(max_usdt_long, max_usdt_short);
    }

    const qtyDecimal = WebSocketUrl === '' ? Number(qty_decimal_btc) : Number(currenciesdata?.quantity_decimal ?? currenciesdata?.qty_decimal) || 0;
    const final_max_qty_floored = floorToDecimals(final_max_qty, qtyDecimal);
    const final_max_usdt_from_floored = final_max_qty_floored * max_est_price;

    const maxValue = selectData_usdt === 'USDT' ? final_max_usdt_from_floored : final_max_qty_floored;

    const maxOrderQty = (selectData === 'Limit' || selectData === 'Stop Limit') ?
        WebSocketUrl === '' ? max_OrderQty :
            currenciesdata?.maxOrderQty : WebSocketUrl === '' ?
            max_OrderQty_Mkt : currenciesdata?.maxMktOrderQty;

    const maxOrderQty_pos = position_item?.maxOrderQty

    // const max_est_price_pos = selectData == 'Market'
    //     ? position_item?.mark_price : limit_price_close >
    //         position_item?.mark_price ? limit_price_close : position_item?.mark_price
    // const m_lev_pos = 1 / Number(position_item?.leverage);
    // const m_fees_pos = 2 * Number(takerFeeRate);
    // const m_lev_fees_pos = Number(takerFeeRate) / Number(position_item?.leverage);

    // const total_max_pos = m_lev_pos + m_fees_pos - m_lev_fees_pos;
    // const price_total_po = Number(max_est_price_pos) * total_max_pos;

    // const max_qty_pos = Number(safeBalance) / price_total_po;
    // const max_usdt_pos = max_qty_pos * Number(max_est_price_pos);

    // const maxValue_pos = selectData_usdt === 'USDT'
    //     ? max_usdt_pos : max_qty_pos;

    const positionQty = Math.abs(Number(position_item?.size || 0));
    const maxValue_pos = positionQty
    const handleAmount = (text) => {
        const RedexPrice = /^\d*\.?\d*$/;
        if (!RedexPrice.test(text)) return;
        const qtyStep = WebSocketUrl === '' ? qty_step : currenciesdata?.qty_step;
        const qtyDecimal = WebSocketUrl === '' ? Number(qty_decimal_btc) : Number(currenciesdata?.quantity_decimal ?? currenciesdata?.qty_decimal) || 0;
        const usdtDecimal = WebSocketUrl === '' ? Number(totprice_amut_decimal_BTC) : Number(totprice_amut_decimal);
        const finalUsdtDecimals = isNaN(usdtDecimal) ? 4 : usdtDecimal;

        const inputDecimals = selectData_usdt === 'USDT' ? finalUsdtDecimals : qtyDecimal;
        const [intPart, decPart] = text.split('.');
        let formatted = intPart;
        if (decPart !== undefined) {
            formatted += '.' + decPart.slice(0, inputDecimals);
        }

        let numericValue = parseFloat(formatted);
        if (selectData_usdt === 'USDT') {
            const price = isMarketLike ? Number(lastPrice) : Number(pricebuy);
            if (price > 0) {
                const coinQty = numericValue / price;
                if (!isNaN(coinQty) && coinQty > maxOrderQty) {
                    numericValue = maxOrderQty * price;
                    formatted = Number(numericValue).toFixed(finalUsdtDecimals);
                }
            }
        } else {
            if (!isNaN(numericValue) && numericValue > maxOrderQty) {
                numericValue = maxOrderQty;
                formatted = Number(maxOrderQty).toFixed(qtyDecimal);
            }
        }

        if (qtyStep && Number(qtyStep) !== 0 && !isNaN(numericValue) && selectData_usdt !== 'USDT') {
            const isValidStep = numericValue % Number(qtyStep) === 0;
            if (!isValidStep) {
                // setAmountError(`Amount must be a multiple of ${qtyStep}`);
            } else {
                setAmountError('');
            }
        }

        if (text === '') {
            setAmountError('');
        }
        setAmountBuy(formatted);

        const priceVal = isMarketLike ? lastPrice : pricebuy;
        recalculateCostsAndValues(formatted, priceVal);

        setShowResult(false);
        setShowResultSell(false);
    };

    // const handlePriceChange_take_profit = text => {
    //     const RedexPrice = /^\d*\.?\d*$/;
    //     if (!RedexPrice.test(text)) return;

    //     setTake_profit_price(text);

    //     const entry_price = Number(position_item?.entry_price);
    //     const qty = Number(position_item?.size);
    //     const leverage = Number(position_item?.leverage);
    //     const position_value = Number(position_item?.position_value);

    //     if (!entry_price || !qty || !leverage || !position_value || !text) {
    //         setRoi_percentage_TP('');
    //         return;
    //     }

    //     const tp_price = Number(text);
    //     const side = (position_item?.side || '').toUpperCase();

    //     let roi = 0;

    //     if (side === 'BUY') {
    //         roi = ((tp_price - entry_price) * qty * 100) / (position_value / leverage);
    //     } else if (side === 'SELL') {
    //         roi = ((entry_price - tp_price) * qty * 100) / (position_value / leverage);
    //     }
    //     setRoi_percentage_TP(roi.toFixed(2).toString());
    // };

    const handlePriceChange_take_profit = (text, itemData) => {
        const RedexPrice = /^\d*\.?\d*$/;
        if (!RedexPrice.test(text)) return;

        setTake_profit_price(text);

        const entry_price = Number(itemData?.entry_price);
        const qty = Number(itemData?.size);
        const leverage = Number(itemData?.leverage);
        const position_value = Number(itemData?.position_value);

        if (!entry_price || !qty || !leverage || !position_value || !text) {
            setRoi_percentage_TP('');
            return;
        }

        const tp_price = Number(text);
        const side = (itemData?.side || '').toUpperCase();

        let roi = 0;

        if (side === 'BUY') {
            roi = ((tp_price - entry_price) * qty * 100) / (position_value / leverage);
        } else if (side === 'SELL') {
            roi = ((entry_price - tp_price) * qty * 100) / (position_value / leverage);
        }

        setRoi_percentage_TP(roi.toFixed(2));
    };

    const MaxLengthPrice_take_profit = () => {
        if (modal_TP) {
            const priceStr = String(take_profit_price || '');
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(position_item?.price_decimal) + 1;
            }
        } else {
            const priceStr = String(take_profit_price || '');
            if (WebSocketUrlBtc) {
                if (priceStr.includes('.')) {
                    return priceStr.split('.')[0].length + parseFloat(currenciesdata?.price_decimal) + 1;
                }
            } else {
                if (priceStr.includes('.')) {
                    return priceStr.split('.')[0].length + parseFloat(price_decimal_btc) + 1;
                }
            }
        }
        return;
    };

    const handlePriceChange_Partial_Position = text => {
        const RedexPrice = /^\d*\.?\d*$/;
        if (RedexPrice.test(text)) {
            setPartial_pos_TP_Limit(text);
        }
    };

    const MaxLengthPrice_trailing_stop = () => {
        if (modal_TS) {
            const priceStr = String(trailing_stop || '');
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(position_item?.price_decimal) + 1;
            }
        } else {
            const priceStr = String(trailing_stop || '');
            if (WebSocketUrlBtc) {
                if (priceStr.includes('.')) {
                    return priceStr.split('.')[0].length + parseFloat(currenciesdata?.price_decimal) + 1;
                }
            } else {
                if (priceStr.includes('.')) {
                    return priceStr.split('.')[0].length + parseFloat(price_decimal_btc) + 1;
                }
            }
        }

        return;
    };

    const handlePriceChange_trailing_stop = text => {
        const RedexPrice = /^\d*\.?\d*$/;
        if (!RedexPrice.test(text)) return;

        setTrailing_stop(text);

        // const entry_price = Number(position_item?.entry_price);
        // const qty = Number(position_item?.size);
        // const leverage = Number(position_item?.leverage);
        // const position_value = Number(position_item?.position_value);

        // if (!entry_price || !qty || !leverage || !position_value || !text) {
        //     setRoi_percentage_TP('');
        //     return;
        // }

        // const tp_price = Number(text);
        // const side = (position_item?.side || '').toUpperCase();

        // let roi = 0;

        // if (side === 'BUY') {
        //     roi = ((tp_price - entry_price) * qty * 100) / (position_value / leverage);
        // } else if (side === 'SELL') {
        //     roi = ((entry_price - tp_price) * qty * 100) / (position_value / leverage);
        // }
        // setRoi_percentage_TP(roi.toFixed(2).toString());
    };

    const totprice_amut_decimal_pos =
        parseFloat(position_item?.price_decimal) + parseFloat(position_item?.qty_decimal);
    const MaxLengthPrice_Increase_margin = () => {
        if (modal_AM) {
            const priceStr = String(increase_margin_value || '');
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(totprice_amut_decimal_pos) + 1;
            }
        }
        else {
            const priceStr = String(increase_margin_value || '');
            if (WebSocketUrlBtc) {
                if (priceStr.includes('.')) {
                    return priceStr.split('.')[0].length + parseFloat(totprice_amut_decimal) + 1;
                }
            } else {
                if (priceStr.includes('.')) {
                    return priceStr.split('.')[0].length + parseFloat(totprice_amut_decimal_BTC) + 1;
                }
            }
        }
        return;
    };

    const handlePriceChange_Increase_margin = text => {
        const RedexPrice = /^\d*\.?\d*$/;
        if (RedexPrice.test(text)) {
            setIncrease_margin_value(text);
        }
    };

    const MaxLengthPrice_price_openorder_modify = () => {
        const priceStr = String(price_open_order_modify || '');
        if (WebSocketUrlBtc) {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(openOrder_item?.price_decimal) + 1;
            }
        } else {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(openOrder_item?.price_decimal) + 1;
            }
        }
        return;
    };

    const handlePriceChange_amount_openorder_modify = text => {
        const RedexPrice = /^\d*\.?\d*$/;
        if (RedexPrice.test(text)) {
            setAmount_open_order_modify(text);
        }
    };

    const MaxLengthPrice_amount_openorder_modify = () => {
        const priceStr = String(amount_open_order_modify || '');
        if (WebSocketUrlBtc) {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(openOrder_item?.qty_decimal) + 1;
            }
        } else {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(openOrder_item?.qty_decimal) + 1;
            }
        }
        return;
    };

    const handlePriceChange_price_openorder_modify = text => {
        const RedexPrice = /^\d*\.?\d*$/;
        if (RedexPrice.test(text)) {
            setPrice_open_order_modify(text);
        }
    };

    const MaxLengthPrice_take_profit_open = () => {
        const priceStr = String(take_profit_price_open || '');
        if (WebSocketUrlBtc) {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(openOrder_item?.price_decimal) + 1;
            }
        } else {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(openOrder_item?.price_decimal) + 1;
            }
        }
        return;
    };

    // const handlePriceChange_TakeProfit_open = text => {
    //     const RedexPrice = /^\d*\.?\d*$/;
    //     if (!RedexPrice.test(text)) return;

    //     setTake_profit_price_open(text);

    //     const entry_price = Number(openOrder_item?.order_price);
    //     const qty = Number(openOrder_item?.size);
    //     const leverage = Number(openOrder_item?.leverage);
    //     const position_value = Number(openOrder_item?.order_value);

    //     if (!entry_price || !qty || !leverage || !position_value || !text) {
    //         setRoi_percentage_TP_open('');
    //         return;
    //     }

    //     const tp_price = Number(text);
    //     const side = (openOrder_item?.side || '').toUpperCase();

    //     let roi = 0;

    //     if (side === 'BUY') {
    //         roi = ((tp_price - entry_price) * qty * 100) / (position_value / leverage);
    //     } else if (side === 'SELL') {
    //         roi = ((entry_price - tp_price) * qty * 100) / (position_value / leverage);
    //     }
    //     setRoi_percentage_TP_open(roi.toFixed(2).toString());
    //     if (text === '') {
    //         setRoi_percentage_TP_open('');
    //     }
    // };

    const handlePriceChange_TakeProfit_open = (text, itemData) => {
        const RedexPrice = /^\d*\.?\d*$/;
        if (!RedexPrice.test(text)) return;

        setTake_profit_price_open(text);

        const entry_price = Number(itemData?.order_price);
        const qty = Number(itemData?.size);
        const leverage = Number(itemData?.leverage);
        const margin = (entry_price * qty) / leverage;

        if (!entry_price || !qty || !leverage || !margin || text === '') {
            setRoi_percentage_TP_open('');
            return;
        }

        const tp_price = Number(text);
        const side = (itemData?.side || '').toUpperCase();

        let roi = 0;

        if (side === 'BUY') {
            roi = ((tp_price - entry_price) * qty * 100) / margin;
        } else if (side === 'SELL') {
            roi = ((entry_price - tp_price) * qty * 100) / margin;
        }

        setRoi_percentage_TP_open(roi.toFixed(2));
    };

    // const MaxLengthPrice_take_profit_open_modify = () => {
    //     const priceStr = String(take_profit_price_open_modify || '');
    //     if (WebSocketUrlBtc) {
    //         if (priceStr.includes('.')) {
    //             return priceStr.split('.')[0].length + parseFloat(openOrder_item?.price_decimal) + 1;
    //         }
    //     } else {
    //         if (priceStr.includes('.')) {
    //             return priceStr.split('.')[0].length + parseFloat(openOrder_item?.price_decimal) + 1;
    //         }
    //     }
    //     return;
    // };

    // const handlePriceChange_TakeProfit_open_modify = text => {
    //     const RedexPrice = /^\d*\.?\d*$/;
    //     if (!RedexPrice.test(text)) return;

    //     setTake_profit_price_open_modify(text);

    //     const entry_price = Number(openOrder_item?.take_profit?.trigger_price);
    //     const qty = Number(openOrder_item?.qty);
    //     const leverage = Number(openOrder_item?.leverage);
    //     const position_value = Number(openOrder_item?.order_value);

    //     if (!entry_price || !qty || !leverage || !position_value || !text) {
    //         setRoi_percentage_TP_open_modify('');
    //         return;
    //     }

    //     const tp_price = Number(text);
    //     const side = (openOrder_item?.side || '').toUpperCase();

    //     let roi = 0;

    //     if (side === 'BUY') {
    //         roi = ((tp_price - entry_price) * qty * 100) / (position_value / leverage);
    //     } else if (side === 'SELL') {
    //         roi = ((entry_price - tp_price) * qty * 100) / (position_value / leverage);
    //     }
    //     setRoi_percentage_TP_open_modify(roi.toFixed(2).toString());
    //     if (text === '') {
    //         setRoi_percentage_TP_open_modify('');
    //     }
    // };

    const MaxLengthRoi_take_profit_open = () => {
        const priceStr = String(roi_percentage_TP_open || '');
        if (WebSocketUrlBtc) {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(2) + 1;
            }
        } else {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(2) + 1;
            }
        }
        return;
    };

    const handleRoiChange_TakeProfit_open = text => {
        const RedexPrice = /^\d*\.?\d*$/;
        if (RedexPrice.test(text)) {
            setRoi_percentage_TP_open(text);
        }

        if (text === '') {
            setTake_profit_price_open('');
            return;
        }

        const entry_price = Number(openOrder_item?.order_price);
        const qty = Number(openOrder_item?.size);
        const leverage = Number(openOrder_item?.leverage);
        const margin = (entry_price * qty) / leverage;

        if (!entry_price || !qty || !leverage || !margin) {
            return;
        }

        const profit_percent = margin * Number(text) / 100;
        const add_profit = profit_percent / qty;

        if ((openOrder_item?.side).toUpperCase() === 'BUY') {
            setTake_profit_price_open((entry_price + add_profit).toFixed(openOrder_item?.price_decimal).toString());
        } else if ((openOrder_item?.side).toUpperCase() === 'SELL') {
            setTake_profit_price_open((entry_price - add_profit).toFixed(openOrder_item?.price_decimal).toString());
        }
    };

    // const MaxLengthRoi_take_profit_open_modify = () => {
    //     const priceStr = String(roi_percentage_TP_open_modify || '');
    //     if (WebSocketUrlBtc) {
    //         if (priceStr.includes('.')) {
    //             return priceStr.split('.')[0].length + parseFloat(2) + 1;
    //         }
    //     } else {
    //         if (priceStr.includes('.')) {
    //             return priceStr.split('.')[0].length + parseFloat(2) + 1;
    //         }
    //     }
    //     return;
    // };

    // const handleRoiChange_TakeProfit_open_modify = text => {
    //     const RedexPrice = /^\d*\.?\d*$/;
    //     if (RedexPrice.test(text)) {
    //         setRoi_percentage_TP_open_modify(text);
    //     }
    //     const profit = (Number(openOrder_item?.order_value) / Number(openOrder_item?.leverage));
    //     const profit_percent = profit * Number(text) / 100;
    //     const add_profit = profit_percent / Number(openOrder_item?.qty);
    //     if ((openOrder_item?.side).toUpperCase() === 'BUY') {
    //         setTake_profit_price_open_modify(((Number(openOrder_item?.order_price) + add_profit).toFixed(openOrder_item?.price_decimal)).toString())
    //     } else if ((openOrder_item?.side).toUpperCase() === 'SELL') {
    //         setTake_profit_price_open_modify((Number(openOrder_item?.order_price - add_profit).toFixed(openOrder_item?.price_decimal)).toString())
    //     };
    //     if (text === '') {
    //         setTake_profit_price_open_modify('');
    //     }
    // }

    const MaxLengthRoi_SL_open = () => {
        const priceStr = String(roi_percentage_SL_open || '');
        if (WebSocketUrlBtc) {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(2) + 1;
            }
        } else {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(2) + 1;
            }
        }
        return;
    };

    const handleRoiChange_SL_open = text => {
        // remove minus
        let cleaned = text.replace(/[^0-9.]/g, '');

        // prevent multiple dots
        const parts = cleaned.split('.');
        if (parts.length > 2) {
            cleaned = parts[0] + '.' + parts.slice(1).join('');
        }

        const regex = /^[0-9]*\.?[0-9]*$/;
        if (!regex.test(cleaned)) return;

        // 👇 UI me minus force
        setRoi_percentage_SL_open(cleaned ? `-${cleaned}` : '');

        if (cleaned === '') {
            setStop_loss_price_open('');
            return;
        }

        const entry_price = Number(openOrder_item?.order_price);
        const qty = Number(openOrder_item?.size);
        const leverage = Number(openOrder_item?.leverage);
        const margin = (entry_price * qty) / leverage;

        if (!entry_price || !qty || !leverage || !margin) {
            return;
        }

        // 👇 calculation ke liye positive value
        const numericValue = Number(cleaned);

        const loss_percent = (margin * numericValue) / 100;
        const add_loss = loss_percent / qty;

        if ((openOrder_item?.side).toUpperCase() === 'BUY') {
            setStop_loss_price_open(
                (entry_price - add_loss)
                    .toFixed(openOrder_item?.price_decimal)
                    .toString()
            );
        } else if ((openOrder_item?.side).toUpperCase() === 'SELL') {
            setStop_loss_price_open(
                (entry_price + add_loss)
                    .toFixed(openOrder_item?.price_decimal)
                    .toString()
            );
        }
    };

    // const MaxLengthRoi_SL_open_modify = () => {
    //     const priceStr = String(roi_percentage_SL_open_modify || '');
    //     if (WebSocketUrlBtc) {
    //         if (priceStr.includes('.')) {
    //             return priceStr.split('.')[0].length + parseFloat(2) + 1;
    //         }
    //     } else {
    //         if (priceStr.includes('.')) {
    //             return priceStr.split('.')[0].length + parseFloat(2) + 1;
    //         }
    //     }
    //     return;
    // };

    // const handleRoiChange_SL_open_modify = text => {
    //     const RedexPrice = /^\d*\.?\d*$/;
    //     if (RedexPrice.test(text)) {
    //         setRoi_percentage_SL_open_modify(text);
    //     }
    //     const loss = (Number(openOrder_item?.order_value) / Number(openOrder_item?.leverage));
    //     const loss_percent = loss * Number(text) / 100;
    //     const add_loss = loss_percent / Number(openOrder_item?.qty);
    //     if ((openOrder_item?.side).toUpperCase() === 'BUY') {
    //         setStop_loss_price_open_modify((Number(openOrder_item?.order_price - add_loss).toFixed(openOrder_item?.price_decimal)).toString())
    //     } else if ((openOrder_item?.side).toUpperCase() === 'SELL') {
    //         setStop_loss_price_open_modify((Number(Number(openOrder_item?.order_price) + add_loss).toFixed(openOrder_item?.price_decimal)).toString())
    //     };
    //     if (text === '') {
    //         setStop_loss_price_open_modify('');
    //     }
    // }

    const MaxLengthPrice_SL_open = () => {
        const priceStr = String(stop_loss_price_open || '');
        if (WebSocketUrlBtc) {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(openOrder_item?.price_decimal) + 1;
            }
        } else {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(openOrder_item?.price_decimal) + 1;
            }
        }
        return;
    };

    // const handlePriceChange_SL_open = text => {
    //     const RedexPrice = /^\d*\.?\d*$/;
    //     if (RedexPrice.test(text)) {
    //         setStop_loss_price_open(text);
    //     }
    //     const entry_price = Number(openOrder_item?.order_price);
    //     const qty = Number(openOrder_item?.size);
    //     const leverage = Number(openOrder_item?.leverage);
    //     const position_value = Number(openOrder_item?.order_value);

    //     if (!entry_price || !qty || !leverage || !position_value || !text) {
    //         setRoi_percentage_SL_open('');
    //         return;
    //     }

    //     const tp_price = Number(text);
    //     const side = (openOrder_item?.side || '').toUpperCase();

    //     let roi = 0;

    //     if (side === 'BUY') {
    //         roi = ((tp_price - entry_price) * qty * 100) / (position_value / leverage);
    //     } else if (side === 'SELL') {
    //         roi = ((entry_price - tp_price) * qty * 100) / (position_value / leverage);
    //     }
    //     setRoi_percentage_SL_open(roi.toFixed(2).toString());
    //     if (text === '') {
    //         setRoi_percentage_SL_open('');
    //     }
    // }
    const handlePriceChange_SL_open = (text, itemData) => {
        const RedexPrice = /^\d*\.?\d*$/;
        if (!RedexPrice.test(text)) return;

        setStop_loss_price_open(text);

        const entry_price = Number(itemData?.order_price);
        const qty = Number(itemData?.size);
        const leverage = Number(itemData?.leverage);
        const margin = (entry_price * qty) / leverage;

        if (!entry_price || !qty || !leverage || !margin || text === '') {
            setRoi_percentage_SL_open('');
            return;
        }

        const sl_price = Number(text);
        const side = (itemData?.side || '').toUpperCase();

        let roi = 0;

        if (side === 'BUY') {
            roi = ((sl_price - entry_price) * qty * 100) / margin;
        } else if (side === 'SELL') {
            roi = ((entry_price - sl_price) * qty * 100) / margin;
        }

        // 👇 always negative ROI (stop loss = loss)
        const finalRoi = -Math.abs(roi);

        setRoi_percentage_SL_open(finalRoi.toFixed(2));
    };

    // const MaxLengthPrice_SL_open_modify = () => {
    //     const priceStr = String(stop_loss_price_open_modify || '');
    //     if (WebSocketUrlBtc) {
    //         if (priceStr.includes('.')) {
    //             return priceStr.split('.')[0].length + parseFloat(openOrder_item?.price_decimal) + 1;
    //         }
    //     } else {
    //         if (priceStr.includes('.')) {
    //             return priceStr.split('.')[0].length + parseFloat(openOrder_item?.price_decimal) + 1;
    //         }
    //     }
    //     return;
    // };

    // const handlePriceChange_SL_open_modify = text => {
    //     const RedexPrice = /^\d*\.?\d*$/;
    //     if (RedexPrice.test(text)) {
    //         setStop_loss_price_open_modify(text);
    //     }
    //     const entry_price = Number(openOrder_item?.order_price);
    //     const qty = Number(openOrder_item?.qty);
    //     const leverage = Number(openOrder_item?.leverage);
    //     const position_value = Number(openOrder_item?.order_value);

    //     if (!entry_price || !qty || !leverage || !position_value || !text) {
    //         setRoi_percentage_SL_open_modify('');
    //         return;
    //     }

    //     const tp_price = Number(text);
    //     const side = (openOrder_item?.side || '').toUpperCase();

    //     let roi = 0;

    //     if (side === 'BUY') {
    //         roi = ((tp_price - entry_price) * qty * 100) / (position_value / leverage);
    //     } else if (side === 'SELL') {
    //         roi = ((entry_price - tp_price) * qty * 100) / (position_value / leverage);
    //     }
    //     setRoi_percentage_SL_open_modify(roi.toFixed(2).toString());
    //     if (text === '') {
    //         setRoi_percentage_SL_open_modify('');
    //     }
    // }
    const MaxLengthPrice_Decrease_margin = () => {
        if (modal_AM) {
            const priceStr = String(increase_margin_value || '');
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(totprice_amut_decimal_pos) + 1;
            }
        } else {
            const priceStr = String(decrease_margin_value || '');
            if (WebSocketUrlBtc) {
                if (priceStr.includes('.')) {
                    return priceStr.split('.')[0].length + parseFloat(totprice_amut_decimal) + 1;
                }
            } else {
                if (priceStr.includes('.')) {
                    return priceStr.split('.')[0].length + parseFloat(totprice_amut_decimal_BTC) + 1;
                }
            }
        }
        return;
    };

    const handlePriceChange_Decrease_margin = text => {
        const RedexPrice = /^\d*\.?\d*$/;
        if (RedexPrice.test(text)) {
            setDecrease_margin_value(text);
        }
    };

    const MaxLengthPrice_Limit_close = () => {
        const priceStr = String(limit_price_close || '');
        if (WebSocketUrlBtc) {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(position_item?.price_decimal) + 1;
            }
        } else {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(position_item?.price_decimal) + 1;
            }
        }
        return;
    };

    const handlePriceChange_Limit_close = text => {
        const RedexPrice = /^\d*\.?\d*$/;
        if (RedexPrice.test(text)) {
            setLimit_price_close(text);
        }
    };

    const MaxLengthPrice_limit_qty_close = () => {
        const priceStr = String(limit_qty_close || '');
        if (WebSocketUrlBtc) {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(position_item?.qty_decimal) + 1;
            }
        } else {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(position_item?.qty_decimal) + 1;
            }
        }
        return;
    };

    // const handlePriceChange_limit_qty_close = text => {
    //     const RedexPrice = /^\d*\.?\d*$/;
    //     if (RedexPrice.test(text)) {
    //         setLimit_qty_close(text);
    //     }
    // };

    const handlePriceChange_limit_qty_close = (text) => {
        const RedexPrice = /^\d*\.?\d*$/;
        if (!RedexPrice.test(text)) return;
        const qtyStep = position_item?.qty_step;
        const qtyDecimal = Number(position_item?.qty_decimal) || 0;
        const [intPart, decPart] = text.split('.');
        let formatted = intPart;
        if (decPart !== undefined) {
            formatted += '.' + decPart.slice(0, qtyDecimal);
        }

        const currSymbol = position_item?.symbol;
        // const position_items = position.find(item => item.symbol === currSymbol);

        if (selectData == 'Market') {
            const qty = Number(text);
            const price = Number(position_item?.mark_price);
            const leverage = Number(position_item?.leverage);

            const calcBuyCost = (q, price) => {
                if (selectData_usdt == 'USDT') {
                    const im = q / leverage;
                    const feeOpen = q * takerFeeRate;
                    const feeClose = q * (1 - 1 / leverage) * takerFeeRate;
                    return im + feeOpen + feeClose;
                } else {
                    const im = (q * price) / leverage;
                    const feeOpen = q * price * takerFeeRate;
                    const feeClose = q * price * (1 - 1 / leverage) * takerFeeRate;
                    return im + feeOpen + feeClose;
                }
            };

            const calcSellCost = (q, price) => {
                if (selectData_usdt == 'USDT') {
                    const im = q / leverage;
                    const feeOpen = q * takerFeeRate;
                    const feeClose = q * (1 + 1 / leverage) * takerFeeRate;
                    return im + feeOpen + feeClose;
                } else {
                    const im = (q * price) / leverage;
                    const feeOpen = q * price * takerFeeRate;
                    const feeClose = q * price * (1 + 1 / leverage) * takerFeeRate;
                    return im + feeOpen + feeClose;
                }
            };

            if (selectData_usdt == 'USDT') {
                setBuyValue(qty / price)
                setSellValue(qty / price)
            } else {
                setBuyValue(qty * price)
                setSellValue(qty * price)
            }

            if (currSymbol) {
                if (position_item.side == 'Buy') {
                    setBuyCost(calcBuyCost(qty, price));

                    if (qty <= position_item?.size) {
                        setSellCost(0);
                    } else {
                        const extraQty = qty - position_item?.size;
                        setSellCost(calcSellCost(extraQty, price));
                    }
                } else {
                    setSellCost(calcSellCost(qty, price));
                    if (qty <= position_item?.size) {
                        setBuyCost(0);
                    } else {
                        const extraQty = qty - position_item?.size;
                        setBuyCost(calcBuyCost(extraQty, price));
                    }
                }
            } else {
                setBuyCost(calcBuyCost(qty, price));
                setSellCost(calcSellCost(qty, price));
            }
        }

        if (selectData === 'Limit') {
            const qty = Number(text);
            const priceBuy = Number(limit_price_close);
            const priceSell = Number(position_item?.mark_price);
            const leverage = Number(position_item?.leverage);

            const calcBuyCost = (q, price) => {
                if (selectData_usdt == 'USDT') {
                    const im = q / leverage;
                    const feeOpen = q * takerFeeRate;
                    const feeClose = q * (1 - 1 / leverage) * takerFeeRate;
                    return im + feeOpen + feeClose;
                } else {
                    const im = (q * price) / leverage;
                    const feeOpen = q * price * takerFeeRate;
                    const feeClose = q * price * (1 - 1 / leverage) * takerFeeRate;
                    return im + feeOpen + feeClose;
                }
            };

            const calcSellCost = (q, price) => {
                if (selectData_usdt == 'USDT') {
                    const im = q / leverage;
                    const feeOpen = q * takerFeeRate;
                    const feeClose = q * (1 + 1 / leverage) * takerFeeRate;
                    return im + feeOpen + feeClose;
                } else {
                    const im = (q * price) / leverage;
                    const feeOpen = q * price * takerFeeRate;
                    const feeClose = q * price * (1 + 1 / leverage) * takerFeeRate;
                    return im + feeOpen + feeClose;
                }
            };

            if (priceBuy > priceSell) {
                if (selectData_usdt == 'USDT') {
                    setBuyValue(qty / priceSell);
                    setSellValue(qty / priceBuy);
                } else {
                    setSellValue(priceBuy * qty);
                    setBuyValue(priceSell * qty);
                }

            } else {
                if (selectData_usdt == 'USDT') {
                    setBuyValue(qty / priceBuy);
                    setSellValue(qty / priceSell);
                } else {
                    setSellValue(priceSell * qty);
                    setBuyValue(priceBuy * qty);
                }
            }

            if (currSymbol) {
                if (position_item.side == 'Buy') {
                    const buyCost = calcBuyCost(qty, priceBuy > priceSell ? priceSell : priceBuy);
                    setBuyCost(buyCost);

                    if (qty <= position_item?.size) {
                        setSellCost(0);
                    } else {
                        const extraQty = qty - position_item?.size;
                        const sellCost = calcSellCost(extraQty, priceBuy > priceSell ? priceBuy : priceSell);
                        setSellCost(sellCost);
                    }
                } else {
                    const sellCost = calcSellCost(qty, priceBuy > priceSell ? priceBuy : priceSell);
                    setSellCost(sellCost);
                    if (qty <= position_item?.size) {
                        setBuyCost(0);
                    } else {
                        const extraQty = qty - position_item?.size;
                        const buyCost = calcBuyCost(extraQty, priceBuy > priceSell ? priceSell : priceBuy);
                        setBuyCost(buyCost);
                    }
                }
            } else {
                if (priceBuy > priceSell) {
                    const buyCost = calcBuyCost(qty, priceSell);
                    const sellCost = calcSellCost(qty, priceBuy);
                    setBuyCost(buyCost);
                    setSellCost(sellCost);
                }
                else {
                    const buyCost = calcBuyCost(qty, priceBuy);
                    const sellCost = calcSellCost(qty, priceSell);
                    setBuyCost(buyCost);
                    setSellCost(sellCost);
                }
            }
        }

        let numericValue = parseFloat(formatted);
        if (selectData_usdt == 'USDT') {
        }
        else {
            if (!isNaN(numericValue) && numericValue > maxValue_pos) {
                numericValue = maxValue_pos;
                formatted = Number(maxValue_pos).toFixed(position_item?.qty_decimal);
            }
        }
        if (qtyStep && Number(qtyStep) !== 0 && !isNaN(numericValue)) {
            const isValidStep = numericValue % Number(qtyStep) === 0;
            if (!isValidStep) {
                // setAmountError(`Amount must be a multiple of ${qtyStep}`);
            } else {
                setAmountError('');
            }
        }

        if (text === '') {
            setAmountError('');
        }

        setLimit_qty_close(formatted);
        // text.value = numericValue || 0;

        setShowResult(false);
        setShowResultSell(false);
    };
    const MaxLengthPrice_Partial_Position = () => {
        if (modal_TP) {
            const priceStr = String(partial_pos_TP_Limit || '');
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(position_item?.price_decimal) + 1;
            }
        } else {
            const priceStr = String(partial_pos_TP_Limit || '');
            if (WebSocketUrlBtc) {
                if (priceStr.includes('.')) {
                    return priceStr.split('.')[0].length + parseFloat(currenciesdata?.price_decimal) + 1;
                }
            } else {
                if (priceStr.includes('.')) {
                    return priceStr.split('.')[0].length + parseFloat(price_decimal_btc) + 1;
                }
            }
        }
        return;
    };

    const handlePriceChange_SL_Limit_PartisalPosition = text => {
        const RedexPrice = /^\d*\.?\d*$/;
        if (RedexPrice.test(text)) {
            setPartial_pos_SL_Limit(text);
        }
    };

    const MaxLengthPrice_trailing_stop_price = () => {
        if (modal_TS) {
            const priceStr = String(trailing_stop_price || '');
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(position_item?.price_decimal) + 1;
            }
        }
        else {
            const priceStr = String(trailing_stop_price || '');
            if (WebSocketUrlBtc) {
                if (priceStr.includes('.')) {
                    return priceStr.split('.')[0].length + parseFloat(currenciesdata?.price_decimal) + 1;
                }
            } else {
                if (priceStr.includes('.')) {
                    return priceStr.split('.')[0].length + parseFloat(price_decimal_btc) + 1;
                }
            }
        }
        return;
    };


    const handlePriceChange_trailing_stop_limit = text => {
        const RedexPrice = /^\d*\.?\d*$/;
        if (RedexPrice.test(text)) {
            setTrailing_stop_price(text);
        }
    };

    const MaxLengthPrice_market_close = () => {
        const priceStr = String(close_qty_market || '');
        if (WebSocketUrlBtc) {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(position_item?.qty_decimal) + 1;
            }
        } else {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(position_item?.qty_decimal) + 1;
            }
        }
        return;
    };

    // const handlePriceChange_market_close = text => {
    //     const RedexPrice = /^\d*\.?\d*$/;
    //     if (RedexPrice.test(text)) {
    //         setClose_qty_market(text);
    //     }
    // };

    const handlePriceChange_market_close = (text) => {
        const RedexPrice = /^\d*\.?\d*$/;
        if (!RedexPrice.test(text)) return;
        const qtyStep = position_item?.qty_step;
        const qtyDecimal = Number(position_item?.qty_decimal) || 0;
        const [intPart, decPart] = text.split('.');
        let formatted = intPart;
        if (decPart !== undefined) {
            formatted += '.' + decPart.slice(0, qtyDecimal);
        }

        const currSymbol = position_item?.symbol;
        // const position_items = position.find(item => item.symbol === currSymbol);

        if (selectData == 'Market') {
            const qty = Number(text);
            const price = Number(position_item?.mark_price);
            const leverage = Number(position_item?.leverage);

            const calcBuyCost = (q, price) => {
                if (selectData_usdt == 'USDT') {
                    const im = q / leverage;
                    const feeOpen = q * takerFeeRate;
                    const feeClose = q * (1 - 1 / leverage) * takerFeeRate;
                    return im + feeOpen + feeClose;
                } else {
                    const im = (q * price) / leverage;
                    const feeOpen = q * price * takerFeeRate;
                    const feeClose = q * price * (1 - 1 / leverage) * takerFeeRate;
                    return im + feeOpen + feeClose;
                }
            };

            const calcSellCost = (q, price) => {
                if (selectData_usdt == 'USDT') {
                    const im = q / leverage;
                    const feeOpen = q * takerFeeRate;
                    const feeClose = q * (1 + 1 / leverage) * takerFeeRate;
                    return im + feeOpen + feeClose;
                } else {
                    const im = (q * price) / leverage;
                    const feeOpen = q * price * takerFeeRate;
                    const feeClose = q * price * (1 + 1 / leverage) * takerFeeRate;
                    return im + feeOpen + feeClose;
                }
            };

            if (selectData_usdt == 'USDT') {
                setBuyValue(qty / price)
                setSellValue(qty / price)
            } else {
                setBuyValue(qty * price)
                setSellValue(qty * price)
            }

            if (currSymbol) {
                if (position_item.side == 'Buy') {
                    setBuyCost(calcBuyCost(qty, price));

                    if (qty <= position_item?.size) {
                        setSellCost(0);
                    } else {
                        const extraQty = qty - position_item?.size;
                        setSellCost(calcSellCost(extraQty, price));
                    }
                } else {
                    setSellCost(calcSellCost(qty, price));
                    if (qty <= position_item?.size) {
                        setBuyCost(0);
                    } else {
                        const extraQty = qty - position_item?.size;
                        setBuyCost(calcBuyCost(extraQty, price));
                    }
                }
            } else {
                setBuyCost(calcBuyCost(qty, price));
                setSellCost(calcSellCost(qty, price));
            }
        }

        if (selectData === 'Limit') {
            const qty = Number(text);
            const priceBuy = Number(limit_price_close);
            const priceSell = Number(position_item?.mark_price);
            const leverage = Number(position_item?.leverage);

            const calcBuyCost = (q, price) => {
                if (selectData_usdt == 'USDT') {
                    const im = q / leverage;
                    const feeOpen = q * takerFeeRate;
                    const feeClose = q * (1 - 1 / leverage) * takerFeeRate;
                    return im + feeOpen + feeClose;
                } else {
                    const im = (q * price) / leverage;
                    const feeOpen = q * price * takerFeeRate;
                    const feeClose = q * price * (1 - 1 / leverage) * takerFeeRate;
                    return im + feeOpen + feeClose;
                }
            };

            const calcSellCost = (q, price) => {
                if (selectData_usdt == 'USDT') {
                    const im = q / leverage;
                    const feeOpen = q * takerFeeRate;
                    const feeClose = q * (1 + 1 / leverage) * takerFeeRate;
                    return im + feeOpen + feeClose;
                } else {
                    const im = (q * price) / leverage;
                    const feeOpen = q * price * takerFeeRate;
                    const feeClose = q * price * (1 + 1 / leverage) * takerFeeRate;
                    return im + feeOpen + feeClose;
                }
            };

            if (priceBuy > priceSell) {
                if (selectData_usdt == 'USDT') {
                    setBuyValue(qty / priceSell);
                    setSellValue(qty / priceBuy);
                } else {
                    setSellValue(priceBuy * qty);
                    setBuyValue(priceSell * qty);
                }

            } else {
                if (selectData_usdt == 'USDT') {
                    setBuyValue(qty / priceBuy);
                    setSellValue(qty / priceSell);
                } else {
                    setSellValue(priceSell * qty);
                    setBuyValue(priceBuy * qty);
                }
            }

            if (currSymbol) {
                if (position_item.side == 'Buy') {
                    const buyCost = calcBuyCost(qty, priceBuy > priceSell ? priceSell : priceBuy);
                    setBuyCost(buyCost);

                    if (qty <= position_item?.size) {
                        setSellCost(0);
                    } else {
                        const extraQty = qty - position_item?.size;
                        const sellCost = calcSellCost(extraQty, priceBuy > priceSell ? priceBuy : priceSell);
                        setSellCost(sellCost);
                    }
                } else {
                    const sellCost = calcSellCost(qty, priceBuy > priceSell ? priceBuy : priceSell);
                    setSellCost(sellCost);
                    if (qty <= position_item?.size) {
                        setBuyCost(0);
                    } else {
                        const extraQty = qty - position_item?.size;
                        const buyCost = calcBuyCost(extraQty, priceBuy > priceSell ? priceSell : priceBuy);
                        setBuyCost(buyCost);
                    }
                }
            } else {
                if (priceBuy > priceSell) {
                    const buyCost = calcBuyCost(qty, priceSell);
                    const sellCost = calcSellCost(qty, priceBuy);
                    setBuyCost(buyCost);
                    setSellCost(sellCost);
                }
                else {
                    const buyCost = calcBuyCost(qty, priceBuy);
                    const sellCost = calcSellCost(qty, priceSell);
                    setBuyCost(buyCost);
                    setSellCost(sellCost);
                }
            }
        }

        let numericValue = parseFloat(formatted);
        if (selectData_usdt == 'USDT') {
        }
        else {
            if (!isNaN(numericValue) && numericValue > maxValue_pos) {
                numericValue = maxValue_pos;
                formatted = Number(maxValue_pos).toFixed(position_item?.qty_decimal);
            }
        }
        if (qtyStep && Number(qtyStep) !== 0 && !isNaN(numericValue)) {
            const isValidStep = numericValue % Number(qtyStep) === 0;
            if (!isValidStep) {
                // setAmountError(`Amount must be a multiple of ${qtyStep}`);
            } else {
                setAmountError('');
            }
        }

        if (text === '') {
            setAmountError('');
        }

        setClose_qty_market(formatted);
        // text.value = numericValue || 0;

        setShowResult(false);
        setShowResultSell(false);
    };
    const MaxLengthPrice_Sl_Limit_PartisalPosition = () => {
        if (modal_TP) {
            const priceStr = String(partial_pos_SL_Limit || '');
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(position_item?.price_decimal) + 1;
            }
        } else {
            const priceStr = String(partial_pos_SL_Limit || '');
            if (WebSocketUrlBtc) {
                if (priceStr.includes('.')) {
                    return priceStr.split('.')[0].length + parseFloat(currenciesdata?.price_decimal) + 1;
                }
            } else {
                if (priceStr.includes('.')) {
                    return priceStr.split('.')[0].length + parseFloat(price_decimal_btc) + 1;
                }
            }
        }
        return;
    };

    const handlePriceChange_TP_PartisalPosition = text => {
        const RedexPrice = /^\d*\.?\d*$/;
        if (!RedexPrice.test(text)) return;
        setPartial_pos_TP(text);
        const entry_price = Number(position_item?.entry_price);
        const qty = Number(position_item?.size);
        const leverage = Number(position_item?.leverage);
        const position_value = Number(position_item?.position_value);

        if (!entry_price || !qty || !leverage || !position_value || !text) {
            setPartial_pos_TP_Roi('');
            return;
        }

        const tp_price = Number(text);
        const side = (position_item?.side || '').toUpperCase();

        let roi = 0;

        if (side === 'BUY') {
            roi = ((tp_price - entry_price) * qty * 100) / (position_value / leverage);
        } else if (side === 'SELL') {
            roi = ((entry_price - tp_price) * qty * 100) / (position_value / leverage);
        }
        setPartial_pos_TP_Roi(roi.toFixed(2).toString());
    };

    const MaxLengthPrice_TP_PartialPosition = () => {
        if (modal_TP) {
            const priceStr = String(partial_pos_TP || '');
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(position_item?.price_decimal) + 1;
            }
        } else {
            const priceStr = String(partial_pos_TP || '');
            if (WebSocketUrlBtc) {
                if (priceStr.includes('.')) {
                    return priceStr.split('.')[0].length + parseFloat(currenciesdata?.price_decimal) + 1;
                }
            } else {
                if (priceStr.includes('.')) {
                    return priceStr.split('.')[0].length + parseFloat(price_decimal_btc) + 1;
                }
            }
        }
        return;
    };

    // const handlePriceChange_stop_loss = text => {
    //     const RedexPrice = /^\d*\.?\d*$/;
    //     if (RedexPrice.test(text)) {
    //         setStop_loss_price(text);
    //     }
    //     const entry_price = Number(position_item?.entry_price);
    //     const qty = Number(position_item?.size);
    //     const leverage = Number(position_item?.leverage);
    //     const position_value = Number(position_item?.position_value);

    //     if (!entry_price || !qty || !leverage || !position_value || !text) {
    //         setRoi_percentage_SL('');
    //         return;
    //     }

    //     const tp_price = Number(text);
    //     const side = (position_item?.side || '').toUpperCase();

    //     let roi = 0;

    //     if (side === 'BUY') {
    //         roi = ((tp_price - entry_price) * qty * 100) / (position_value / leverage);
    //     } else if (side === 'SELL') {
    //         roi = ((entry_price - tp_price) * qty * 100) / (position_value / leverage);
    //     }
    //     setRoi_percentage_SL(roi.toFixed(2).toString());
    // };
    const handlePriceChange_stop_loss = (text, itemData) => {
        const RedexPrice = /^\d*\.?\d*$/;

        if (RedexPrice.test(text)) {
            setStop_loss_price(text);
        }

        const entry_price = Number(itemData?.entry_price);
        const qty = Number(itemData?.size);
        const leverage = Number(itemData?.leverage);
        const position_value = Number(itemData?.position_value);

        if (!entry_price || !qty || !leverage || !position_value || !text) {
            setRoi_percentage_SL('');
            return;
        }

        const sl_price = Number(text);
        const side = (itemData?.side || '').toUpperCase();

        let roi = 0;

        if (side === 'BUY') {
            roi = ((sl_price - entry_price) * qty * 100) / (position_value / leverage);
        } else if (side === 'SELL') {
            roi = ((entry_price - sl_price) * qty * 100) / (position_value / leverage);
        }

        setRoi_percentage_SL(roi.toFixed(2));
    };

    const MaxLengthPrice_SL_PartisalPosition = () => {
        if (modal_TP) {
            const priceStr = String(partial_pos_SL || '');
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(position_item?.price_decimal) + 1;
            }
        } else {
            const priceStr = String(partial_pos_SL || '');
            if (WebSocketUrlBtc) {
                if (priceStr.includes('.')) {
                    return priceStr.split('.')[0].length + parseFloat(currenciesdata?.price_decimal) + 1;
                }
            } else {
                if (priceStr.includes('.')) {
                    return priceStr.split('.')[0].length + parseFloat(price_decimal_btc) + 1;
                }
            }
        }
        return;
    };

    const handlePriceChange_SL_PartisalPosition = text => {
        const RedexPrice = /^\d*\.?\d*$/;
        if (RedexPrice.test(text)) {
            setPartial_pos_SL(text);
        }
        const entry_price = Number(position_item?.entry_price);
        const qty = Number(position_item?.size);
        const leverage = Number(position_item?.leverage);
        const position_value = Number(position_item?.position_value);

        if (!entry_price || !qty || !leverage || !position_value || !text) {
            setPartial_pos_SL_Roi('');
            return;
        }

        const tp_price = Number(text);
        const side = (position_item?.side || '').toUpperCase();

        let roi = 0;

        if (side === 'BUY') {
            roi = ((tp_price - entry_price) * qty * 100) / (position_value / leverage);
        } else if (side === 'SELL') {
            roi = ((entry_price - tp_price) * qty * 100) / (position_value / leverage);
        }
        setPartial_pos_SL_Roi(roi.toFixed(2).toString());
    };

    const MaxLengthPrice_stop_loss = () => {
        if (modal_TP) {
            const priceStr = String(stop_loss_price || '');
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(position_item?.price_decimal) + 1;
            }
        } else {
            const priceStr = String(stop_loss_price || '');
            if (WebSocketUrlBtc) {
                if (priceStr.includes('.')) {
                    return priceStr.split('.')[0].length + parseFloat(currenciesdata?.price_decimal) + 1;
                }
            } else {
                if (priceStr.includes('.')) {
                    return priceStr.split('.')[0].length + parseFloat(price_decimal_btc) + 1;
                }
            }
        }
        return;
    };

    const handlePriceChange_take_profit_Mkt = text => {
        const RedexPrice = /^\d*\.?\d*$/;
        if (RedexPrice.test(text)) {
            setTake_profit_price_Mkt(text);
        }

    };

    // const handlePriceChange_Roi_TP = text => {
    //     const RedexPrice = /^\d*\.?\d*$/;
    //     if (RedexPrice.test(text)) {
    //         setRoi_percentage_TP(text);
    //     }
    //     const profit = (Number(position_item?.position_value) / Number(position_item?.leverage));
    //     const profit_percent = profit * Number(text) / 100;
    //     const add_profit = profit_percent / Number(position_item?.size);
    //     if ((position_item?.side).toUpperCase() === 'BUY') {
    //         setTake_profit_price(((Number(position_item?.entry_price) + add_profit).toFixed(2)).toString())
    //     } else if ((position_item?.side).toUpperCase() === 'SELL') {
    //         setTake_profit_price((Number(position_item?.entry_price - add_profit).toFixed(2)).toString())
    //     };
    //     if (text === '') {
    //         setTake_profit_price('');
    //     }
    // }

    const handlePriceChange_Roi_TP = (text) => {
        // Only allow positive numbers for TP
        const RedexPrice = /^\d*\.?\d*$/;
        if (RedexPrice.test(text)) {
            setRoi_percentage_TP(text);
        }

        // Stop early if the field is cleared
        if (text === "") {
            setTake_profit_price("");
            // setTpPnL("");
            return;
        }

        const margin = Number(position_item?.position_value) / Number(position_item?.leverage);
        const target_profit_amount = (margin * Number(text)) / 100;
        const price_diff = target_profit_amount / Number(position_item?.size);

        const side = (position_item?.side || "").toUpperCase();
        let newTpPrice = 0;

        if (side === "BUY") {
            newTpPrice = Number(position_item?.entry_price) + price_diff;
        } else if (side === "SELL") {
            newTpPrice = Number(position_item?.entry_price) - price_diff;
            if (newTpPrice < 0) newTpPrice = 0; // Prevent negative prices
        }

        setTake_profit_price(newTpPrice.toFixed(5).toString()); // Used .toFixed(5) for your specific example sizes

        // const pnl = calculatePnL(
        //     Number(position_item?.entry_price),
        //     newTpPrice,
        //     Number(position_item?.size),
        //     side
        // );

        // setTpPnL(Number(pnl));
    };
    const handlePriceChange_Roi_SL = (text) => {
        let clean = text.replace(/[^0-9.]/g, '');

        const parts = clean.split('.');
        if (parts.length > 2) {
            clean = parts[0] + '.' + parts.slice(1).join('');
        }

        const RedexPrice = /^\d*\.?\d*$/;

        if (RedexPrice.test(clean)) {
            setRoi_percentage_SL(clean ? `-${clean}` : '');
        }

        if (clean === "") {
            setStop_loss_price("");
            return;
        }

        const margin = Number(position_item?.position_value) / Number(position_item?.leverage);

        const target_roi = Number(clean); // always positive for calculation
        const expected_loss_amount = (margin * target_roi) / 100;
        const price_diff = expected_loss_amount / Number(position_item?.size);

        const side = (position_item?.side || "").toUpperCase();
        let newSlPrice = 0;

        if (side === "BUY") {
            newSlPrice = Number(position_item?.entry_price) - price_diff;
            if (newSlPrice < 0) newSlPrice = 0;
        } else if (side === "SELL") {
            newSlPrice = Number(position_item?.entry_price) + price_diff;
        }

        setStop_loss_price(newSlPrice.toFixed(5).toString());
    };

    const calculatePnlUsdt = (entryPrice, targetPrice, size, side) => {
        const entry = Number(entryPrice);
        const target = Number(targetPrice);
        const qty = Number(size);
        const normalizedSide = (side || '').toUpperCase();

        if (!Number.isFinite(entry) || !Number.isFinite(target) || !Number.isFinite(qty) || qty <= 0) {
            return null;
        }

        if (normalizedSide === 'BUY') {
            return (target - entry) * qty;
        }
        if (normalizedSide === 'SELL') {
            return (entry - target) * qty;
        }
        return null;
    };

    const formatUsdtAmount = (value) => {
        if (!Number.isFinite(value)) {
            return '--';
        }
        return Math.abs(value).toFixed(4);
    };

    const MaxLengthPrice_roi_tp = () => {
        const priceStr = String(roi_percentage_TP || '');
        if (WebSocketUrlBtc) {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(2) + 1;
            }
        } else {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(2) + 1;
            }
        }
        return;
    };

    const handlePriceChange_Roi_TP_par = text => {
        const RedexPrice = /^\d*\.?\d*$/;
        if (RedexPrice.test(text)) {
            setPartial_pos_TP_Roi(text);
        }
        const profit = (Number(position_item?.position_value) / Number(position_item?.leverage));
        const profit_percent = profit * Number(text) / 100;
        const add_profit = profit_percent / Number(position_item?.size);
        if ((position_item?.side).toUpperCase() === 'BUY') {
            setPartial_pos_TP(((Number(position_item?.entry_price) + add_profit).toFixed(2)).toString())
        } else if ((position_item?.side).toUpperCase() === 'SELL') {
            setPartial_pos_TP((Number(position_item?.entry_price - add_profit).toFixed(2)).toString())
        };
        if (text === '') {
            setPartial_pos_TP('');
        }
    }

    const MaxLengthPrice_roi_tp_par = () => {
        const priceStr = String(partial_pos_TP_Roi || '');
        if (WebSocketUrlBtc) {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(2) + 1;
            }
        } else {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(2) + 1;
            }
        }
        return;
    };

    // const handlePriceChange_Roi_SL = text => {
    //     let cleaned = text.replace('-', '');
    //     const regex = /^[0-9]*\.?[0-9]*$/;
    //     if (!regex.test(cleaned)) return;
    //     setRoi_percentage_SL(cleaned);
    //     const loss = (Number(position_item?.position_value) / Number(position_item?.leverage));
    //     const loss_percent = loss * Number(text) / 100;
    //     const add_loss = loss_percent / Number(position_item?.size);
    //     if ((position_item?.side).toUpperCase() === 'BUY') {
    //         setStop_loss_price((Number(position_item?.entry_price - add_loss).toFixed(2)).toString())
    //     } else if ((position_item?.side).toUpperCase() === 'SELL') {
    //         setStop_loss_price((Number(Number(position_item?.entry_price) + add_loss).toFixed(2)).toString())
    //     };
    //     if (text === '') {
    //         setStop_loss_price('');
    //     }
    // }

    const MaxLengthPrice_roi_sl = () => {
        const priceStr = String(roi_percentage_SL || '');
        if (WebSocketUrlBtc) {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(2) + 1;
            }
        } else {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(2) + 1;
            }
        }
        return;
    };

    const handlePriceChange_Roi_SL_par = text => {
        let clean = text.replace(/[^0-9.]/g, '');
        const parts = clean.split('.');
        if (parts.length > 2) {
            clean = parts[0] + '.' + parts.slice(1).join('');
        }
        const RedexPrice = /^\d*\.?\d*$/;
        if (RedexPrice.test(clean)) {
            setPartial_pos_SL_Roi(clean ? `-${clean}` : '');
        }
        if (clean === '') {
            setPartial_pos_SL('');
            return;
        }
        // 👇 calculation ke liye positive value
        const numericValue = Number(clean);

        const loss = Number(position_item?.position_value) / Number(position_item?.leverage);
        const loss_percent = (loss * numericValue) / 100;
        const add_loss = loss_percent / Number(position_item?.size);

        if ((position_item?.side).toUpperCase() === 'BUY') {
            setPartial_pos_SL(
                (Number(position_item?.entry_price) - add_loss).toFixed(2).toString()
            );
        } else if ((position_item?.side).toUpperCase() === 'SELL') {
            setPartial_pos_SL(
                (Number(position_item?.entry_price) + add_loss).toFixed(2).toString()
            );
        }
    };
    const MaxLengthPrice_roi_sl_par = () => {
        const priceStr = String(partial_pos_SL_Roi || '');
        if (WebSocketUrlBtc) {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(currenciesdata?.price_decimal) + 1;
            }
        } else {
            if (priceStr.includes('.')) {
                return priceStr.split('.')[0].length + parseFloat(price_decimal_btc) + 1;
            }
        }
        return;
    };
    const MaxLengthPrice_take_profit_Mkt = () => {
        if (WebSocketUrlBtc) {
            if (take_profit_price_Mkt.includes('.')) {
                return take_profit_price_Mkt.split('.')[0].length + parseFloat(currenciesdata?.price_decimal) + 1;
            }
        } else {
            if (take_profit_price_Mkt.includes('.')) {
                return take_profit_price_Mkt.split('.')[0].length + parseFloat(price_decimal_btc) + 1;
            }
        }
        return;
    };

    const handlePriceChange_stop_loss_Mkt = text => {
        const RedexPrice = /^\d*\.?\d*$/;
        if (RedexPrice.test(text)) {
            setStop_limit_price_Mkt(text);
        }

    };
    const MaxLengthPrice_stop_loss_Mkt = () => {
        if (WebSocketUrlBtc) {
            if (stop_limit_price_Mkt.includes('.')) {
                return stop_limit_price_Mkt.split('.')[0].length + parseFloat(currenciesdata?.price_decimal) + 1;
            }
        } else {
            if (stop_limit_price_Mkt.includes('.')) {
                return stop_limit_price_Mkt.split('.')[0].length + parseFloat(price_decimal_btc) + 1;
            }
        }
        return;
    };
    const priceplus = () => {
        if (WebSocketUrlBtc) {
            setPriceBuy(number[currenciesdata?.price_decimal]);
            let numericValue =
                parseFloat(pricebuy) + parseFloat(number[currenciesdata?.price_decimal]);
            if (numericValue >= 0) {
                setPriceBuy(numericValue.toFixed(currenciesdata?.price_decimal));
            }
        } else {
            setPriceBuy(number[price_decimal_btc]);
            let numericValue =
                parseFloat(pricebuy) + parseFloat(number[price_decimal_btc]);
            if (numericValue >= 0) {
                setPriceBuy(numericValue.toFixed(price_decimal_btc));
            }
        }
    };
    const priceminus = () => {
        if (WebSocketUrlBtc) {
            let numericValues =
                parseFloat(pricebuy) - parseFloat(number[currenciesdata?.price_decimal]);
            if (numericValues >= 0) {
                setPriceBuy(numericValues.toFixed(currenciesdata?.price_decimal));
            }
        }
        else {
            let numericValues =
                parseFloat(pricebuy) - parseFloat(number[price_decimal_btc]);
            if (numericValues >= 0) {
                setPriceBuy(numericValues.toFixed(price_decimal_btc));
            }
        }
    };

    const setTPSL_Funtion = (item) => {
        setModal_TP(true);
        setPosition_item(item);
        setSplitActiveTab('TP');

        const tp = Number(item?.take_profit);
        const sl = Number(item?.stop_loss);
        const defaultQty = item?.size != null ? String(item.size) : '';

        setSplitTpOrders([
            { id: 1, price: tp > 0 ? tp.toString() : '', exitQty: defaultQty, roi: '', sizePercent: defaultQty ? '100.0' : '', inputMode: 'price', qtyMode: 'qty' }
        ]);
        setSplitSlOrders([
            { id: 1, price: sl > 0 ? sl.toString() : '', exitQty: defaultQty, roi: '', sizePercent: defaultQty ? '100.0' : '', inputMode: 'price', qtyMode: 'qty' }
        ]);

        if (tp > 0) {
            const tpStr = tp.toString();
            setTake_profit_price(tpStr);
            handlePriceChange_take_profit(tpStr, item); // 👈 FIX
        } else {
            setTake_profit_price('');
            setRoi_percentage_TP('');
        }

        if (sl > 0) {
            const slStr = sl.toString();
            setStop_loss_price(slStr);
            handlePriceChange_stop_loss(slStr, item); // 👈 already correct
        } else {
            setStop_loss_price('');
            setRoi_percentage_SL('');
        }
    };

    const setTPSL_Funtion_Open_Orders = (item) => {
        setOpenOrder_item(item);
        setModal_TP_Open(true);

        const tp = Number(item?.take_profit);
        const sl = Number(item?.stop_loss);

        if (tp > 0) {
            const tpStr = tp.toString();
            setTake_profit_price_open(tpStr);
            handlePriceChange_TakeProfit_open(tpStr, item); // 👈 FIX
        } else {
            setTake_profit_price_open('');
            setRoi_percentage_TP_open('');
        }

        if (sl > 0) {
            const slStr = sl.toString();
            setStop_loss_price_open(slStr);
            handlePriceChange_SL_open(slStr, item); // 👈 FIX
        } else {
            setStop_loss_price_open('');
            setRoi_percentage_SL_open('');
        }
    };
    const setModify_Open_Orders = (item) => {
        setModal_modify(true)
        setOpenOrder_item(item)
        setPrice_open_order_modify(item?.order_price)
        setAmount_open_order_modify(item?.size)
    }

    // const setTP_modify_open_orders = (item) => {
    //     setModal_modify_TP_Open(true)
    //     setOpenOrder_item(item)
    //     setTake_profit_price_open(item?.take_profit)
    //     setStop_loss_price_open(item?.stop_loss)
    // }
    const setTrailingStop = (item) => {
        setModal_TS(true)
        setPosition_item(item)
    }
    const setAdjustMargin = ({ item, margin_balance }) => {
        setModal_AM(true)
        setPosition_item(item)
        setInitialMargin(margin_balance)
    }
    const setCloseBy = (item) => {
        setModal_close_by(true)
        setPosition_item(item)
        setClose_qty_market(item?.size != null ? String(item?.size) : '')
        setLimit_price_close(item?.mark_price != null ? String(item?.mark_price) : '')
        setLimit_qty_close(item?.size != null ? String(item?.size) : '')
    }
    const viewShotRef = useRef();
    const viewShotUsdtRef = useRef();
    const [selectedItem, setSelectedItem] = useState(null);
    const [sharePreviewVisible, setSharePreviewVisible] = useState(false);
    const [sharePreviewIndex, setSharePreviewIndex] = useState(0);
    const [sharePreviewImages, setSharePreviewImages] = useState([]);
    const [sharePreviewLoading, setSharePreviewLoading] = useState(false);
    const shareCardWidth = 1200;
    const shareCardHeight = 1800;
    const shareCaptureOptions = {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
        width: shareCardWidth,
        height: shareCardHeight,
    };
    const hiddenShareCardStyle = {
        position: 'absolute',
        left: -10000,
        top: 0,
        width: shareCardWidth,
        height: shareCardHeight,
        backgroundColor: '#080C14',
    };
    const shareCardBackgroundStyle = {
        width: shareCardWidth,
        height: shareCardHeight,
        paddingTop: 70,
        backgroundColor: '#080C14',
    };


    const generateImage = async (mode = 'percentage') => {
        try {
            setSharePreviewLoading(true);
            if (!viewShotRef.current || !viewShotUsdtRef.current) {
                setSharePreviewLoading(false);
                return;
            }

            // Wait for next frame to ensure UI is rendered
            await new Promise(resolve => requestAnimationFrame(resolve));
            await new Promise(resolve => setTimeout(resolve, 120));

            const percentageUri = await viewShotRef.current.capture();
            const usdtUri = await viewShotUsdtRef.current.capture();

            if (mode === 'preview') {
                setSharePreviewImages([
                    { id: 'percentage', uri: percentageUri },
                    { id: 'usdt', uri: usdtUri },
                ]);
                setSharePreviewIndex(0);
                setSharePreviewLoading(false);
                if (!sharePreviewLoaderShown) {
                    setSharePreviewLoaderShown(true);
                }
                // Don't set sharePreviewVisible here, already handled in handleSharePress
                return;
            }

            const selectedUri = mode === 'usdt' ? usdtUri : percentageUri;

            const shareOptions = {
                url: selectedUri,
                type: 'image/png',
                failOnCancel: false,
            };

            await Share.open(shareOptions);
            setSharePreviewLoading(false);
        } catch (err) {
            setSharePreviewLoading(false);
        }
    };

    const handleSharePress = (item) => {
        setSelectedItem(item);
        setSharePreviewVisible(true); // Modal turant khol do
        setTimeout(() => {
            generateImage('preview');
        }, 50); // Minimal delay for state update
    };

    const shareSelectedPreview = async () => {
        try {
            const current = sharePreviewImages[sharePreviewIndex];
            if (!current?.uri) return;

            await Share.open({
                url: current.uri,
                type: 'image/png',
                failOnCancel: false,
            });
        } catch (err) {
        }
    };

    const onSharePreviewScrollEnd = (e) => {
        const width = e?.nativeEvent?.layoutMeasurement?.width || 1;
        const x = e?.nativeEvent?.contentOffset?.x || 0;
        const index = Math.round(x / width);
        setSharePreviewIndex(index);
    };

    async function GetRefferal(Token) {
        try {
            const response = await axios({
                url: OnboardingUrl + 'user/getReferralCodeURl',
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${Token}`,
                },
            });
            if (response.status == 200) {
                let data = response.data;
                if (data.status === '1') {
                    setReferralCode(data.data.referral_code);
                    setReferralLink(data.data.referral_url);
                } else {
                    setToast(data.message);
                }
            }
        } catch (error) {
            if (Token) {
                ApiResponseHandler({ error, navigation, showToast });
            }
        }
    }

    const Positions = () => {
        const selectedUnrealisedPnlValue = selectedItem
            ? (selectedItem?.side === 'Buy'
                ? Number(selectedItem?.mark_price - selectedItem?.entry_price) * Number(selectedItem?.size)
                : Number(selectedItem?.entry_price - selectedItem?.mark_price) * Number(selectedItem?.size))
            : 0;

        const selectedMarginBalance = selectedItem
            ? (Number(selectedItem?.position_balance) === 0
                ? Number(selectedItem?.initial_margin)
                : Number(selectedItem?.position_balance))
            : 0;

        const selectedUnrealisedPnlPc = selectedMarginBalance > 0
            ? Number(selectedUnrealisedPnlValue / selectedMarginBalance) * 100
            : 0;

        return (
            <View style={{ marginBottom: hp(30) }}>
                {position?.length === 0 ? (
                    <>
                        {token ? (<>
                            <View
                                style={{
                                    justifyContent: 'center',
                                    alignItems: 'center',
                                    marginTop: hp(8),
                                }}>
                                <Image
                                    source={
                                        Theme === 'Dark'
                                            ? ImagePath.searchiconlight
                                            : ImagePath.searchicondark
                                    }
                                    style={styles.iconseacrh}
                                />
                                <Text style={{ color: ColorPath.lightgray2, fontSize: 14, marginTop: hp(1) }}>
                                    No Position Orders.
                                </Text>
                            </View>
                        </>) : (
                            <>
                                <View
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'flex-end',
                                        flex: 1,
                                        justifyContent: 'space-between',
                                        marginTop: hp(8), paddingHorizontal: wp(2)
                                    }}>
                                    <TouchableOpacity
                                        onPress={() => {
                                            navigation.navigate('SignUp');
                                        }}
                                        style={[
                                            styles.Withdrawbuttons,
                                            {
                                                backgroundColor:
                                                    Theme == 'Dark'
                                                        ? ColorPath.bluedark
                                                        : ColorPath.lightgray4,
                                            },
                                        ]}>
                                        <Text
                                            style={[
                                                styles.buttontexts,
                                                {
                                                    color:
                                                        Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                },
                                            ]}>
                                            SignUp
                                        </Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        onPress={() => {
                                            Keyboard.dismiss();
                                            navigation.navigate('Login');
                                        }}
                                        style={styles.Withdrawbuttons}>
                                        <Text style={styles.buttontexts}>Login</Text>
                                    </TouchableOpacity>
                                </View>
                            </>
                        )}
                    </>
                ) : (
                    <>
                        {position?.sort(
                            (a, b) => Number(b.create_time) - Number(a.create_time)
                        )?.map((item, index) => {
                            function calculateMarginRisk(pos) {
                                const MM = Number(pos.position_mm);
                                const margin = Number(pos.position_balance);
                                const upnl = Number(pos.unrealised_pnl);
                                const effectiveMargin = margin + upnl;
                                if (effectiveMargin <= 0) return 100; // 
                                return (MM / effectiveMargin) * 100;
                            }
                            const margin_risk = calculateMarginRisk(item);
                            const unrealised_Pnl_value =
                                item?.side === 'Buy'
                                    ? Number(item?.mark_price - item?.entry_price) * Number(item?.size)
                                    : Number(item?.entry_price - item?.mark_price) * Number(item?.size);

                            const initial_margin =
                                item?.initial_margin
                            // item.entry_price * item.size / item.leverage - item.unrealised_pnl;
                            let margin_balance
                            if (item?.position_balance == 0) {
                                margin_balance = initial_margin
                            } else {
                                margin_balance = item?.position_balance
                            }
                            const unrealised_Pnl_pc =
                                Number(unrealised_Pnl_value / margin_balance) * 100;

                            const unrealised_Pnl_value_details =
                                position_item?.side === 'Buy'
                                    ? Number(position_item?.mark_price - position_item?.entry_price) * Number(position_item?.size)
                                    : Number(position_item?.entry_price - position_item?.mark_price) * Number(position_item?.size);

                            const initial_margin_details =
                                position_item?.initial_margin
                            // position_item.entry_price * position_item.size / position_item.leverage - position_item.unrealised_pnl;
                            let margin_balance_details
                            if (position_item?.position_balance == 0) {
                                margin_balance_details = initial_margin_details
                            } else {
                                margin_balance_details = position_item?.position_balance
                            }
                            const unrealised_Pnl_pc_details =
                                Number(unrealised_Pnl_value_details / margin_balance_details) * 100;
                            const takeProfit =
                                item?.take_profit && typeof item?.take_profit === 'object'
                                    ? item?.take_profit?.trigger_price || '--'
                                    : item?.take_profit || '--';

                            const stopLoss =
                                item?.stop_loss && typeof item?.stop_loss === 'object'
                                    ? item?.stop_loss?.trigger_price || '--'
                                    : item?.stop_loss || '--';

                            const trailingStop =
                                item?.trailing_stop && typeof item?.trailing_stop === 'object'
                                    ? item?.trailing_stop?.trigger_price || '--'
                                    : item?.trailing_stop || '--';

                            return (
                                <TouchableOpacity
                                    onPress={() => {
                                        setModal_visible_position_details(true)
                                            , setPosition_item(item)
                                    }}
                                    key={index}
                                    style={{
                                        paddingBottom: hp(2.5),
                                        paddingTop: index === 0 ? 0 : hp(1.5),
                                        borderBottomWidth: index === 0 ? 1 : 0,
                                        borderBottomColor: Theme == 'Dark' ? ColorPath.borderDark : ColorPath.borderLight,
                                        marginTop: hp(1),
                                    }}
                                >
                                    {index === 0 && (
                                        <View style={{ alignItems: 'flex-end', flex: 1 }}>
                                            <TouchableOpacity
                                                // onPress={() => Cancel_All(selectData_Open, token)}
                                                onPress={() => {
                                                    Alert.alert(
                                                        "Confirm",
                                                        "Are you sure you want to cancel all positions?",
                                                        [
                                                            {
                                                                text: "No",
                                                                style: "cancel"
                                                            },
                                                            {
                                                                text: "Yes",
                                                                onPress: () => Cancel_All_Position(token)
                                                            }
                                                        ]
                                                    );
                                                }}

                                                style={[
                                                    styles.cancelbutton,
                                                    {
                                                        backgroundColor:
                                                            Theme == 'Dark'
                                                                ? ColorPath.bluedark
                                                                : ColorPath.lightgray4,
                                                    },
                                                ]}>
                                                <Text
                                                    style={[
                                                        styles.buttontextCancel,
                                                        {
                                                            color:
                                                                Theme == 'Dark'
                                                                    ? ColorPath.white
                                                                    : ColorPath.darkblack,
                                                        },
                                                    ]}>
                                                    Cancel All
                                                </Text>
                                            </TouchableOpacity>
                                        </View>
                                    )}
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', }}>
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.symbol, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>
                                                {item?.symbol}
                                            </Text>

                                            <View style={{ flexDirection: 'row', marginTop: hp(0.5) }}>
                                                <View style={[styles.longTag, {
                                                    backgroundColor:
                                                        item?.side === 'Buy'
                                                            ? (Theme === 'Dark' ? '#162823' : '#defcf2')
                                                            : (Theme === 'Dark' ? '#312020' : '#feeaea')
                                                }]}>
                                                    <Text style={[styles.longText, {
                                                        color:
                                                            item?.side == 'Buy' ? Theme == 'Dark' ?
                                                                ColorPath.green :
                                                                ColorPath.light_green :
                                                                Theme === 'Dark' ?
                                                                    ColorPath.red :
                                                                    ColorPath.light_red
                                                    }]}>{item?.side === 'Buy' ? 'LONG' : 'SHORT'}</Text>
                                                </View>

                                                <Text style={[styles.leverage, {
                                                    color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                    marginLeft: wp(2),
                                                }]}>
                                                    {margin_mode === 'ISOLATED_MARGIN' ? 'Isolated' : 'Cross'} {item?.leverage}x
                                                </Text>
                                            </View>
                                        </View>

                                        <View style={{ flex: 2, alignItems: 'center', }}>
                                            <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack, }]}>Auto Margin</Text>
                                            {/* <TouchableOpacity onPress={() => { Get_Isolated_Margin(futures_id, item) }}>
                                                 <Image source={item?.auto_addMargin === 0 ? ImagePath.auto_top_up : ImagePath.auto_top_up_green} style={{ width: wp(10), height: hp(2.5), marginTop: hp(1), resizeMode: 'contain' }} />
                                             </TouchableOpacity> */}

                                            {/* <Switch
                                                value={item?.auto_addMargin === 1}
                                                onValueChange={() => {
                                                    Get_Isolated_Margin(item);
                                                }}
                                                trackColor={{ false: ColorPath.lightgray4, true: ColorPath.lightgreen }}
                                                thumbColor={item?.auto_addMargin === 1 ? ColorPath.white : ColorPath.lightgray2}
                                                style={{
                                                    marginTop: hp(0.5),
                                                    transform: [{ scaleX: 0.8 }, { scaleY: 0.8 }]
                                                }}
                                            /> */}
                                            <TouchableOpacity
                                                onPress={() => Get_Isolated_Margin(item)}
                                                activeOpacity={0.7}
                                                style={{
                                                    marginTop: hp(0.8),
                                                    transform: [{ scaleX: 1.2 }, { scaleY: 1.2 }],
                                                }}
                                            >
                                                <Image
                                                    source={Theme === 'Dark' ? (item?.auto_addMargin === 1 ? ImagePath.toggle_fill_icon : ImagePath.toggle_icon_dark) : (item?.auto_addMargin === 1 ? ImagePath.toggle_fill_icon : ImagePath.toggle_icon)}
                                                    style={{ width: wp(7), height: hp(3.5), resizeMode: 'contain' }}
                                                />
                                            </TouchableOpacity>
                                        </View>
                                        <View style={{ flex: 0.3, alignItems: 'flex-end', }}>
                                            <TouchableOpacity style={{ width: wp(5), height: hp(2.5), justifyContent: 'center', }} onPress={() => {
                                                handleSharePress(item);
                                            }}>
                                                <Image source={ImagePath.share_icon} style={{ width: wp(5), height: hp(2.5), marginTop: hp(1), resizeMode: 'contain', tintColor: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }} />
                                            </TouchableOpacity>
                                        </View>
                                    </View>

                                    <View style={{ marginTop: hp(1), flexDirection: 'row', }}>
                                        <View style={{ flex: 1, }}>
                                            <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray }]}>
                                                Unrealized PNL ({item?.quote_coin})
                                            </Text>
                                            <Text style={{
                                                color: unrealised_Pnl_value >= 0
                                                    ? (Theme === 'Dark' ? ColorPath.green : ColorPath.light_green)
                                                    : (Theme === 'Dark' ? ColorPath.red : ColorPath.light_red),
                                                fontSize: 16,
                                                fontFamily: FontPath.Poppins_Medium,
                                                marginTop: hp(0.5)
                                            }}>
                                                {Number(unrealised_Pnl_value).toFixed(4)}
                                            </Text>
                                        </View>

                                        <View style={{ flex: 1, alignItems: 'flex-end', }}>
                                            <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray }]}>
                                                ROI
                                            </Text>
                                            <Text style={{
                                                color: unrealised_Pnl_value >= 0
                                                    ? (Theme === 'Dark' ? ColorPath.green : ColorPath.light_green)
                                                    : (Theme === 'Dark' ? ColorPath.red : ColorPath.light_red),
                                                fontFamily: FontPath.Poppins_Medium,
                                                fontSize: 16,
                                                fontFamily: FontPath.Poppins_Medium,
                                                marginTop: hp(0.3)
                                            }}>
                                                {Number(unrealised_Pnl_pc).toFixed(4)}%
                                            </Text>
                                        </View>
                                    </View>

                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: hp(1.5) }}>
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Entry Price ({item?.quote_coin})</Text>
                                            <Text style={[styles.value, { color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray }]}>{truncateDecimal(
                                                parseFloat(item?.entry_price),
                                                item?.price_decimal,
                                            ).toFixed(item?.price_decimal)}</Text>
                                        </View>

                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Est. Liq Price ({item?.quote_coin})</Text>
                                            <Text style={[styles.value, { color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray, }]}>
                                                {item?.liq_price === '' || item?.liq_price == null || margin_mode == 'REGULAR_MARGIN'
                                                    ? '--'
                                                    : truncateDecimal(
                                                        parseFloat(item?.liq_price),
                                                        item?.price_decimal
                                                    ).toFixed(item?.price_decimal)}</Text>
                                        </View>

                                        <View style={{ flex: 1, alignItems: 'flex-end' }}>
                                            <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Mark Price ({item?.quote_coin})</Text>
                                            <Text style={[styles.value, { color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray }]}>{item?.mark_price}</Text>
                                        </View>
                                    </View>

                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: hp(1.5) }}>
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Quantity ({item?.base_coin})</Text>
                                            <Text style={[styles.value, { color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray }]}>{truncateDecimal(
                                                parseFloat(item?.size),
                                                item?.qty_decimal,
                                            ).toFixed(item?.qty_decimal)}</Text>
                                        </View>

                                        <View style={{ flex: 1 }}>
                                            <View style={{ flexDirection: 'row', }}>
                                                <View>
                                                    <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Margin ({item?.quote_coin})</Text>
                                                    <Text style={[styles.value, { color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray, }]}>
                                                        {truncateDecimal(
                                                            parseFloat(margin_balance),
                                                            WebSocketUrl == '' ? totprice_amut_decimal_BTC : totprice_amut_decimal,
                                                        ).toFixed(WebSocketUrl == '' ? totprice_amut_decimal_BTC : totprice_amut_decimal)}
                                                    </Text>
                                                </View>
                                                {
                                                    margin_mode === 'ISOLATED_MARGIN' ? (
                                                        <>
                                                            <TouchableOpacity style={{ width: wp(7), height: hp(3), }} onPress={() => setAdjustMargin({ item, margin_balance })} activeOpacity={0.8}>
                                                                <Image source={ImagePath.edit} style={[styles.edit_icon, { tintColor: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray, marginLeft: wp(1.5) }]} />
                                                            </TouchableOpacity>
                                                        </>
                                                    ) : (
                                                        <>
                                                        </>
                                                    )
                                                }
                                            </View>
                                        </View>

                                        <View style={{ flex: 1, alignItems: 'flex-end' }}>
                                            <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Margin Risk</Text>
                                            <Text style={[styles.value, {
                                                color:
                                                    margin_risk <= 30
                                                        ? ColorPath.green
                                                        : margin_risk <= 50
                                                            ? '#EFB911'
                                                            : ColorPath.red,
                                            }]}>{margin_risk.toFixed(2)}%</Text>
                                        </View>
                                    </View>

                                    {
                                        takeProfit === "0" && stopLoss === "0" ? null : (
                                            <Text
                                                style={[
                                                    styles.pnlValue,
                                                    {
                                                        color:
                                                            Theme == "Dark"
                                                                ? ColorPath.lightgray4
                                                                : ColorPath.gray,
                                                        marginTop: hp(-0.6),
                                                    },
                                                ]}
                                            >
                                                TP/SL {"           "} Entire Position:{" "}
                                                <Text style={{ color: Theme === 'Dark' ? ColorPath.green : ColorPath.light_green, fontWeight: "600" }}>
                                                    {takeProfit}
                                                </Text>{" "}
                                                /{" "}
                                                <Text style={{ color: Theme === 'Dark' ? ColorPath.red : ColorPath.light_red, fontWeight: "600" }}>
                                                    {stopLoss}
                                                </Text>
                                            </Text>
                                        )
                                    }
                                    {
                                        (trailingStop === "--" || trailingStop === "0" || trailingStop === 0) ? null : (
                                            <Text
                                                style={[
                                                    styles.pnlValue,
                                                    {
                                                        color: Theme == "Dark" ? ColorPath.lightgray4 : ColorPath.gray,
                                                        marginTop: takeProfit === "--" && stopLoss === "--" ? hp(-1.5) : hp(1),
                                                    },
                                                ]}
                                            >
                                                Trai. Stop: {"   "}  Retracement:{" "}
                                                <Text
                                                    style={{
                                                        color: Theme == "Dark" ? ColorPath.lightgray4 : ColorPath.gray,
                                                        fontWeight: "600",
                                                    }}
                                                >
                                                    {trailingStop}
                                                </Text>
                                            </Text>
                                        )
                                    }
                                    <ScrollView horizontal showsHorizontalScrollIndicator={true} contentContainerStyle={[styles.buttonRow, { marginTop: takeProfit === '' && stopLoss === '' && trailingStop === '' ? 0 : hp(1) }]}>
                                        <TouchableOpacity onPress={() => { setTPSL_Funtion(item) }} style={[styles.buttonGrey, { backgroundColor: Theme == 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4 }]}>
                                            <Text style={[styles.buttonText, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Set TP/SL</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity onPress={() => { setTrailingStop(item) }} style={[styles.buttonOrange, { backgroundColor: Theme == 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4, marginLeft: hp(2) }]}>
                                            <Text style={[styles.buttonText, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Trailing Stop</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            onPress={() => { Reverse_Position(item) }}
                                            style={[styles.buttonGrey, {
                                                backgroundColor: Theme == 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4,
                                                marginLeft: hp(2)
                                            }]}
                                        >
                                            <Text style={[styles.buttonText, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>
                                                Reverse
                                            </Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity onPress={() => { setCloseBy(item) }} style={[styles.buttonGrey, { backgroundColor: Theme == 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4, marginLeft: hp(2) }]}>
                                            <Text style={[styles.buttonText, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Close By</Text>
                                        </TouchableOpacity>

                                        {/* <TouchableOpacity  style={[styles.buttonGrey, { backgroundColor: Theme == 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4, marginLeft: hp(1) }]}>
                                            <Text style={[styles.buttonText, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Reverse</Text>
                                        </TouchableOpacity> */}

                                    </ScrollView>
                                    <Modal
                                        visible={reverseModal}
                                        transparent
                                        animationType="fade"
                                        onRequestClose={() => {
                                            setReverseModal(false);
                                        }}
                                    >
                                        <View
                                            style={{
                                                flex: 1,
                                                backgroundColor: "rgba(0,0,0,0.5)",
                                                justifyContent: "flex-end",
                                            }}
                                        >
                                            <View
                                                style={{
                                                    backgroundColor: Theme === "Dark" ? ColorPath.modal_background_dark : ColorPath.white,
                                                    paddingHorizontal: wp(4),
                                                    paddingTop: hp(2),
                                                    paddingBottom: hp(3),
                                                    borderTopLeftRadius: 18,
                                                    borderTopRightRadius: 18,
                                                }}
                                            >
                                                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                                                    <View style={{ flexDirection: "row", alignItems: "center" }}>
                                                        <Text
                                                            style={{
                                                                fontSize: 18,
                                                                fontWeight: "700",
                                                                color: Theme === "Dark" ? ColorPath.white : ColorPath.darkblack,
                                                            }}
                                                        >
                                                            Reverse Position
                                                        </Text>
                                                        <Image
                                                            source={ImagePath.warningicon}
                                                            style={{ width: wp(4), height: wp(4), marginLeft: wp(1), tintColor: Theme === "Dark" ? ColorPath.lightgray4 : ColorPath.gray, }}
                                                        />
                                                    </View>

                                                    <TouchableOpacity onPress={() => setReverseModal(false)}>
                                                        <Image
                                                            source={ImagePath.rongicon}
                                                            style={{
                                                                width: wp(5),
                                                                height: wp(5),
                                                                tintColor: Theme === "Dark" ? ColorPath.white : ColorPath.darkblack,
                                                            }}
                                                        />
                                                    </TouchableOpacity>
                                                </View>

                                                <View
                                                    style={{
                                                        flexDirection: "row",
                                                        marginTop: hp(2),
                                                        justifyContent: "space-between",
                                                    }}
                                                >
                                                    <View style={{ flexDirection: "row", alignItems: "center" }}>
                                                        <Text
                                                            style={{
                                                                fontSize: 18,
                                                                fontWeight: "700",
                                                                color: Theme === "Dark" ? ColorPath.white : ColorPath.darkblack,
                                                            }}
                                                        >
                                                            {position_item.symbol}
                                                        </Text>

                                                        <View
                                                            style={{
                                                                marginLeft: wp(2),
                                                                paddingHorizontal: wp(2),
                                                                paddingVertical: hp(0.4),
                                                                borderRadius: 5,
                                                                backgroundColor: Theme === "Dark" ? ColorPath.blue : "#E5E5E5",
                                                            }}
                                                        >
                                                            <Text
                                                                style={{
                                                                    color: Theme === "Dark" ? ColorPath.white : ColorPath.darkblack,
                                                                    fontSize: 12,
                                                                }}
                                                            >
                                                                {margin_mode === "ISOLATED_MARGIN" ? "Isolated" : "Cross"}
                                                            </Text>
                                                        </View>

                                                        <View
                                                            style={{
                                                                marginLeft: wp(1.5),
                                                                paddingHorizontal: wp(2),
                                                                paddingVertical: hp(0.4),
                                                                borderRadius: 5,
                                                                backgroundColor: Theme == 'Dark' ? position_item?.side == 'Buy' ? '#162823' : "#3F1E1E" : position_item?.side == 'Buy' ? '#defcf2' : '#feeaea',
                                                            }}
                                                        >
                                                            <Text
                                                                style={{
                                                                    color: position_item?.side == 'Buy' ? Theme === 'Dark' ?
                                                                        ColorPath.green :
                                                                        ColorPath.light_green :
                                                                        Theme === 'Dark' ?
                                                                            ColorPath.red :
                                                                            ColorPath.light_red,
                                                                    fontSize: 12,
                                                                    fontWeight: "600",
                                                                }}
                                                            >
                                                                {position_item?.side == 'Buy' ? 'Long to Short' : 'Short to Long'}
                                                            </Text>
                                                        </View>
                                                    </View>
                                                </View>

                                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: hp(1.5) }}>
                                                    <Text
                                                        style={{
                                                            color: Theme === "Dark" ? ColorPath.lightgray4 : ColorPath.gray,
                                                            fontSize: 13,
                                                        }}
                                                    >
                                                        Last Price
                                                    </Text>
                                                    <Text
                                                        style={{
                                                            fontSize: 17,
                                                            fontWeight: "600",
                                                            color: Theme === "Dark" ? ColorPath.white : ColorPath.darkblack,
                                                        }}
                                                    >
                                                        {position_item.mark_price}
                                                    </Text>

                                                </View>
                                                <View
                                                    style={{
                                                        backgroundColor: Theme === "Dark" ? ColorPath.blue : ColorPath.lightgray4,
                                                        padding: wp(4),
                                                        borderRadius: 12,
                                                        marginTop: hp(1.5),
                                                    }}
                                                >
                                                    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                                                        <View style={{ flexDirection: "row", alignItems: "center" }}>
                                                            <Text
                                                                style={{
                                                                    fontSize: 16,
                                                                    fontWeight: "600",
                                                                    color: Theme === "Dark" ? ColorPath.white : ColorPath.darkblack,
                                                                }}
                                                            >
                                                                {position_item?.side == 'Buy' ? 'Short to Long' : 'Long to Short'}
                                                            </Text>

                                                            <View
                                                                style={{
                                                                    marginLeft: wp(2),
                                                                    backgroundColor: Theme == 'Dark' ? position_item?.side == 'Buy' ? '#162823' : "#3F1E1E" : position_item?.side == 'Buy' ? '#defcf2' : '#feeaea', paddingHorizontal: wp(2),
                                                                    paddingVertical: hp(0.3),
                                                                    borderRadius: 5,
                                                                }}
                                                            >
                                                                <Text style={{ color: position_item?.side === "Buy" ? Theme === 'Dark' ? ColorPath.green : ColorPath.light_green : Theme === 'Dark' ? ColorPath.red : ColorPath.light_red, fontSize: 12, fontWeight: "600" }}>
                                                                    {position_item?.side == 'Buy' ? "Long" : "Short"}
                                                                </Text>
                                                            </View>

                                                            <View
                                                                style={{
                                                                    backgroundColor: Theme === "Dark" ? "#1F1F1F" : "#E3E3E3",
                                                                    paddingHorizontal: wp(2),
                                                                    paddingVertical: hp(0.3),
                                                                    borderRadius: 5,
                                                                    marginLeft: wp(1.5),
                                                                }}
                                                            >
                                                                <Text
                                                                    style={{
                                                                        color: Theme === "Dark" ? ColorPath.white : ColorPath.darkblack,
                                                                        fontSize: 12,
                                                                    }}
                                                                >
                                                                    {position_item.leverage}x
                                                                </Text>
                                                            </View>
                                                        </View>

                                                        {/* <Text style={{ color: Theme === "Dark" ? ColorPath.white : ColorPath.darkblack }}>
                                                            Market
                                                        </Text> */}
                                                    </View>

                                                    <Text
                                                        style={{
                                                            marginTop: hp(1),
                                                            color: Theme === "Dark" ? ColorPath.lightgray4 : ColorPath.gray,
                                                        }}
                                                    >
                                                        Closing Amount
                                                    </Text>
                                                    <Text
                                                        style={{
                                                            color: Theme === "Dark" ? ColorPath.white : ColorPath.darkblack,
                                                            marginTop: hp(0.3),
                                                            fontSize: 15,
                                                        }}
                                                    >
                                                        {position_item.size}
                                                    </Text>
                                                </View>

                                                <View
                                                    style={{
                                                        backgroundColor: Theme === "Dark" ? ColorPath.blue : "#F7F7F7",
                                                        padding: wp(4),
                                                        borderRadius: 12,
                                                        marginTop: hp(1)
                                                    }}
                                                >
                                                    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                                                        <View style={{ flexDirection: "row", alignItems: "center" }}>
                                                            <Text
                                                                style={{
                                                                    fontSize: 16,
                                                                    fontWeight: "600",
                                                                    color: Theme === "Dark" ? ColorPath.white : ColorPath.darkblack,
                                                                }}
                                                            >
                                                                {position_item?.side == 'Buy' ? 'Long to Short' : 'Short to Long'}
                                                            </Text>

                                                            <View
                                                                style={{
                                                                    marginLeft: wp(2),
                                                                    backgroundColor: Theme == 'Dark' ? position_item?.side == 'Buy' ? '#3F1E1E' : "#162823" : position_item?.side == 'Buy' ? '#feeaea' : '#defcf2', paddingHorizontal: wp(2),
                                                                    paddingVertical: hp(0.3),
                                                                    borderRadius: 5,
                                                                }}
                                                            >
                                                                <Text style={{ color: position_item?.side == 'Buy' ? Theme === 'Dark' ? ColorPath.red : ColorPath.light_red : Theme === 'Dark' ? ColorPath.green : ColorPath.light_green, fontSize: 12, fontWeight: "600" }}>
                                                                    {position_item?.side == 'Buy' ? 'Short' : 'Long'}
                                                                </Text>
                                                            </View>

                                                            <View
                                                                style={{
                                                                    backgroundColor: Theme === "Dark" ? "#1F1F1F" : "#E3E3E3",
                                                                    paddingHorizontal: wp(2),
                                                                    paddingVertical: hp(0.3),
                                                                    borderRadius: 5,
                                                                    marginLeft: wp(1.5),
                                                                }}
                                                            >
                                                                <Text
                                                                    style={{
                                                                        color: Theme === "Dark" ? ColorPath.white : ColorPath.darkblack,
                                                                        fontSize: 12,
                                                                    }}
                                                                >
                                                                    {position_item.leverage}x
                                                                </Text>
                                                            </View>
                                                        </View>

                                                        {/* <Text style={{ color: Theme === "Dark" ? ColorPath.white : ColorPath.darkblack }}>
                                                            Market
                                                        </Text> */}
                                                    </View>

                                                    <Text
                                                        style={{
                                                            marginTop: hp(1),
                                                            color: Theme === "Dark" ? ColorPath.lightgray4 : ColorPath.gray,
                                                        }}
                                                    >
                                                        Est. Position Size
                                                    </Text>

                                                    <Text
                                                        style={{
                                                            color: Theme === "Dark" ? ColorPath.white : ColorPath.darkblack,
                                                            marginTop: hp(0.3),
                                                            fontSize: 15,
                                                        }}
                                                    >
                                                        {position_item.size}
                                                    </Text>
                                                </View>
                                                <View
                                                    style={{
                                                        alignSelf: "center",
                                                        marginVertical: hp(2),
                                                        backgroundColor: Theme === "Dark" ? ColorPath.bluedark : ColorPath.white,
                                                        paddingHorizontal: wp(3),
                                                        paddingVertical: hp(0.8),
                                                        borderRadius: 6,
                                                        flexDirection: "row",
                                                        alignItems: "center", position: "absolute", top: hp(22)
                                                    }}
                                                >
                                                    <Image
                                                        source={ImagePath.updown_arrow}
                                                        style={{ width: wp(4), height: wp(4), tintColor: Theme === "Dark" ? ColorPath.white : ColorPath.darkblack }}
                                                    />
                                                    <Text style={{ color: Theme === "Dark" ? ColorPath.white : ColorPath.darkblack, marginLeft: wp(1.5) }}>
                                                        {position_item?.side == 'Buy' ? 'Long to Short' : 'Short to Long'}
                                                    </Text>
                                                </View>
                                                <Text
                                                    style={{
                                                        marginTop: hp(2.5),
                                                        color: Theme === "Dark" ? ColorPath.lightgray4 : ColorPath.darkblack,
                                                        fontSize: 12,
                                                        fontWeight: "600",
                                                    }}
                                                >
                                                    Note:
                                                    <Text
                                                        style={{
                                                            fontWeight: "400",
                                                        }}
                                                    >
                                                        {" "}
                                                        If funds are insufficient, a smaller reverse position will be opened based on your available margin.
                                                    </Text>
                                                </Text>

                                                <View
                                                    style={{
                                                        flexDirection: "row",
                                                        alignItems: "center",
                                                        marginTop: hp(2),
                                                    }}
                                                >
                                                    <TouchableOpacity
                                                        onPress={() => setDontShow(!dontShow)}
                                                        style={{
                                                            width: wp(5),
                                                            height: wp(5),
                                                            borderRadius: wp(3),
                                                            borderWidth: 1.5,
                                                            borderColor: Theme === "Dark" ? ColorPath.borderDark : ColorPath.borderLight,
                                                            justifyContent: "center",
                                                            alignItems: "center",
                                                            marginRight: wp(2),
                                                        }}
                                                    >
                                                        {dontShow && (
                                                            <View
                                                                style={{
                                                                    width: wp(3),
                                                                    height: wp(3),
                                                                    borderRadius: wp(3),
                                                                    backgroundColor: Theme === "Dark" ? ColorPath.white : ColorPath.darkblack,
                                                                }}
                                                            />
                                                        )}
                                                    </TouchableOpacity>

                                                    <Text
                                                        style={{
                                                            color: Theme === "Dark" ? ColorPath.lightgray3 : ColorPath.gray,
                                                            flex: 1,
                                                            fontSize: 12.5,
                                                        }}
                                                    >
                                                        Don't show this reverse trade confirmation again.
                                                        You can re-enable it anytime in Settings.
                                                    </Text>
                                                </View>
                                                <TouchableOpacity
                                                    style={{
                                                        marginTop: hp(1),
                                                        backgroundColor: ColorPath.lightgreen,
                                                        paddingVertical: hp(1.6),
                                                        borderRadius: 30,
                                                        marginBottom: hp(3),
                                                        // opacity: dontShow ? 1 : 0.5
                                                    }}
                                                    // disabled={!dontShow}
                                                    onPress={() => { Reverse_Position_Confirm(position_item) }}
                                                >
                                                    <Text
                                                        style={{
                                                            color: ColorPath.darkblack,
                                                            textAlign: "center",
                                                            fontSize: 17,
                                                            fontWeight: "700",
                                                        }}
                                                    >
                                                        Confirm
                                                    </Text>
                                                </TouchableOpacity>
                                            </View>
                                        </View>
                                    </Modal>
                                    <Modal
                                        visible={modal_visible_position_details}
                                        transparent
                                        animationType="fade"
                                        onRequestClose={() => {
                                            setModal_visible_position_details(false);
                                        }}
                                    >
                                        <SafeAreaView style={{ backgroundColor: Theme == 'Dark' ? ColorPath.blue : ColorPath.white }}>
                                            <View style={{ flex: 1, paddingHorizontal: wp(4), paddingVertical: hp(1) }}>
                                                <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                                                    <Modal
                                                        animationType="slide"
                                                        transparent={true}
                                                        visible={modal_TP}
                                                        onRequestClose={() => {
                                                            setModal_TP(!modal_TP);
                                                        }}>
                                                        <TouchableOpacity
                                                            activeOpacity={0.8}
                                                            style={{ flex: 1, opacity: 0.5, backgroundColor: 'black' }}
                                                            onPress={() => {
                                                                setModal_TP(!modal_TP);

                                                            }}></TouchableOpacity>
                                                        {toast !== "" && (
                                                            <View style={{
                                                                backgroundColor: ColorPath.lightgreen, top: hp(7.5),
                                                                position: "absolute",
                                                                alignSelf: "center",
                                                                paddingHorizontal: 20,
                                                                paddingVertical: 10,
                                                                borderRadius: 8,
                                                                zIndex: 9999
                                                            }}>
                                                                <Text style={{ fontSize: 12, color: ColorPath.darkblack }}>{toast}</Text>
                                                            </View>
                                                        )}
                                                        <KeyboardAvoidingView
                                                            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                                                        >
                                                            <View
                                                                style={[
                                                                    styles.modalViewModiFy,
                                                                    {
                                                                        backgroundColor:
                                                                            Theme === 'Dark' ? ColorPath.modal_background_dark : ColorPath.white,
                                                                        maxHeight: hp(88),
                                                                    },
                                                                ]}>
                                                                {renderSplitTPSLModalContent()}
                                                                {false && (
                                                                    <>

                                                                        <View style={[styles.infoRow, { marginTop: hp(2), borderBottomWidth: 1, borderBottomColor: Theme == 'Dark' ? ColorPath.borderDark : ColorPath.borderLight }]}>
                                                                            <View>
                                                                                <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Entry Price</Text>
                                                                                <Text style={[
                                                                                    styles.value,
                                                                                    {
                                                                                        color: Theme === 'Dark' ? ColorPath.lightgray4 : ColorPath.gray, marginTop: hp(0.5)
                                                                                    }
                                                                                ]}>
                                                                                    {truncateDecimal(
                                                                                        parseFloat(position_item?.entry_price),
                                                                                        position_item?.price_decimal
                                                                                    ).toFixed(position_item?.price_decimal)}
                                                                                </Text>
                                                                            </View>
                                                                            <View style={{ alignItems: 'center' }}>
                                                                                <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Quantity</Text>
                                                                                <Text style={[styles.value, { color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray, marginTop: hp(0.5) }]}>{truncateDecimal(
                                                                                    parseFloat(position_item?.size),
                                                                                    position_item?.qty_decimal
                                                                                ).toFixed(position_item?.qty_decimal)}</Text>
                                                                            </View>
                                                                            <View style={{ alignItems: 'center' }}>
                                                                                <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Last Traded Price</Text>
                                                                                <Text style={[styles.value, { color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray, marginTop: hp(0.5) }]}>{position_item?.mark_price}</Text>
                                                                            </View>
                                                                            <View>
                                                                                <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Liq. Price</Text>
                                                                                <Text style={[styles.value, { marginTop: hp(0.5), color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray }]}>{position_item?.liq_price === '' ? "--" : truncateDecimal(
                                                                                    parseFloat(position_item?.liq_price),
                                                                                    position_item?.price_decimal
                                                                                ).toFixed(position_item?.price_decimal)}</Text>
                                                                            </View>
                                                                        </View>
                                                                        <View>
                                                                            <View
                                                                                style={{
                                                                                    marginTop: hp(1.5),
                                                                                    flexDirection: 'row',
                                                                                }}>
                                                                                <View>
                                                                                    <TouchableOpacity
                                                                                        activeOpacity={0.8}
                                                                                        style={{
                                                                                            alignItems: 'center', paddingVertical: hp(0.4),
                                                                                        }}
                                                                                        onPress={() => {
                                                                                            setEntire_position(1);
                                                                                            if (!clicked_entire_position) {
                                                                                                setClicked_entire_position(true);
                                                                                                setClicked_part_position(false);
                                                                                            }
                                                                                        }}
                                                                                        disabled={clicked_entire_position}>
                                                                                        <Text
                                                                                            style={{
                                                                                                color:
                                                                                                    Theme == 'Dark'
                                                                                                        ? entire_position == 1
                                                                                                            ? ColorPath.white
                                                                                                            : ColorPath.lightgray2
                                                                                                        : entire_position == 1
                                                                                                            ? ColorPath.darkblack
                                                                                                            : ColorPath.lightgray2,
                                                                                                fontFamily: FontPath.Poppins_Medium,
                                                                                                fontWeight: '400',
                                                                                                textAlign: 'center',
                                                                                                fontSize: 15,
                                                                                                marginHorizontal: entire_position == 0 ? 0 : wp(0.7), marginRight: wp(2)
                                                                                            }}>
                                                                                            Entire Position
                                                                                        </Text>
                                                                                    </TouchableOpacity>
                                                                                    <Image
                                                                                        source={ImagePath.yellowline}
                                                                                        style={{
                                                                                            width: wp(8),
                                                                                            height: hp(4),
                                                                                            resizeMode: 'contain',
                                                                                            marginLeft: wp(11),
                                                                                            marginTop: hp(-1.5),
                                                                                            tintColor:
                                                                                                Theme == 'Dark'
                                                                                                    ? entire_position == 1
                                                                                                        ? ColorPath.lightgreen
                                                                                                        : ColorPath.modal_background_dark
                                                                                                    : entire_position == 1
                                                                                                        ? ColorPath.lightgreen
                                                                                                        : ColorPath.white,
                                                                                        }}
                                                                                    />
                                                                                </View>
                                                                                <View>
                                                                                    <TouchableOpacity
                                                                                        activeOpacity={0.8}
                                                                                        style={{
                                                                                            alignItems: 'center', paddingVertical: hp(0.4),
                                                                                            paddingHorizontal: wp(1.8),
                                                                                        }}
                                                                                        onPress={() => {
                                                                                            onclickEntire();
                                                                                            if (!clicked_part_position) {
                                                                                                setClicked_part_position(true);
                                                                                                setClicked_entire_position(false);
                                                                                            }
                                                                                        }}
                                                                                        disabled={clicked_part_position}>
                                                                                        <Text
                                                                                            style={{
                                                                                                color:
                                                                                                    Theme == 'Dark'
                                                                                                        ? entire_position == 2
                                                                                                            ? ColorPath.white
                                                                                                            : ColorPath.lightgray2
                                                                                                        : entire_position == 2
                                                                                                            ? ColorPath.darkblack
                                                                                                            : ColorPath.lightgray2,
                                                                                                fontFamily: FontPath.Poppins_Medium,
                                                                                                fontWeight: '400',
                                                                                                textAlign: 'center',
                                                                                                fontSize: 15,
                                                                                                marginHorizontal: entire_position == 0 ? 0 : wp(0.7), marginRight: wp(2)
                                                                                            }}>
                                                                                            Partial Position
                                                                                        </Text>
                                                                                    </TouchableOpacity>
                                                                                    <Image
                                                                                        source={ImagePath.yellowline}
                                                                                        style={{
                                                                                            width: wp(8),
                                                                                            height: hp(4),
                                                                                            resizeMode: 'contain',
                                                                                            marginTop: hp(-1.5),
                                                                                            marginLeft: wp(10.5),
                                                                                            tintColor:
                                                                                                Theme == 'Dark'
                                                                                                    ? entire_position == 2
                                                                                                        ? ColorPath.lightgreen
                                                                                                        : ColorPath.modal_background_dark
                                                                                                    : entire_position == 2
                                                                                                        ? ColorPath.lightgreen
                                                                                                        : ColorPath.white,
                                                                                        }}
                                                                                    />
                                                                                </View>
                                                                            </View>
                                                                            <View>{entire_position == 1 ? EntirePosition() : PartialPosition()}</View>
                                                                        </View>
                                                                    </>
                                                                )}
                                                            </View>
                                                        </KeyboardAvoidingView>
                                                    </Modal>
                                                </ScrollView>
                                            </View>
                                        </SafeAreaView>

                                        <SafeAreaView style={{ backgroundColor: Theme == 'Dark' ? ColorPath.blue : ColorPath.white }}>
                                            <View style={{ flex: 1, paddingHorizontal: wp(4), paddingVertical: hp(1) }}>
                                                <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                                                    <Modal
                                                        animationType="slide"
                                                        transparent={true}
                                                        visible={modal_TS}
                                                        onRequestClose={() => {
                                                            setModal_TS(!modal_TS);
                                                        }}>
                                                        <TouchableOpacity
                                                            activeOpacity={0.8}
                                                            style={{ flex: 1, opacity: 0.5, backgroundColor: 'black' }}
                                                            onPress={() => {
                                                                setModal_TS(!modal_TS);

                                                            }}></TouchableOpacity>
                                                        {toast !== "" && (
                                                            <View style={{
                                                                backgroundColor: ColorPath.lightgreen, top: hp(7.5),
                                                                position: "absolute",
                                                                alignSelf: "center",
                                                                paddingHorizontal: 20,
                                                                paddingVertical: 10,
                                                                borderRadius: 8,
                                                                zIndex: 9999
                                                            }}>
                                                                <Text style={{ fontSize: 12, color: ColorPath.darkblack }}>{toast}</Text>
                                                            </View>
                                                        )}
                                                        <KeyboardAvoidingView
                                                            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                                                        >
                                                            <View
                                                                style={[
                                                                    styles.modalViewModiFy,
                                                                    {
                                                                        backgroundColor:
                                                                            Theme === 'Dark' ? ColorPath.modal_background_dark : ColorPath.white,
                                                                    },
                                                                ]}>
                                                                <Text
                                                                    style={[
                                                                        styles.title,
                                                                        {
                                                                            color: Theme === 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                                            fontSize: 18,
                                                                        },
                                                                    ]}>
                                                                    Set Trailing Stop
                                                                </Text>

                                                                <View style={[styles.infoRow, { marginTop: hp(2), borderBottomWidth: 1, borderBottomColor: Theme == 'Dark' ? ColorPath.borderDark : ColorPath.borderLight }]}>
                                                                    <View>
                                                                        <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Entry Price</Text>
                                                                        <Text style={[
                                                                            styles.value,
                                                                            {
                                                                                color: Theme === 'Dark' ? ColorPath.lightgray4 : ColorPath.gray, marginTop: hp(0.5)
                                                                            }
                                                                        ]}>
                                                                            {truncateDecimal(
                                                                                parseFloat(position_item?.entry_price),
                                                                                position_item?.price_decimal
                                                                            ).toFixed(position_item?.price_decimal)}
                                                                        </Text>
                                                                    </View>
                                                                    <View style={{ alignItems: 'center' }}>
                                                                        <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Last Traded Price</Text>
                                                                        <Text style={[styles.value, { color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray, marginTop: hp(0.5) }]}>{position_item?.mark_price}</Text>
                                                                    </View>
                                                                    <View>
                                                                        <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Liq. Price</Text>
                                                                        <Text style={[styles.value, { marginTop: hp(0.5), color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray }]}>{position_item?.liq_price === '' ? "--" : truncateDecimal(
                                                                            parseFloat(position_item?.liq_price),
                                                                            position_item?.price_decimal
                                                                        ).toFixed(position_item?.price_decimal)}</Text>
                                                                    </View>
                                                                </View>
                                                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: hp(2), }}>
                                                                    <Text
                                                                        style={{
                                                                            color:
                                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                                            fontSize: 15,
                                                                        }}>
                                                                        Retracement
                                                                    </Text>

                                                                    <Text
                                                                        style={{
                                                                            color:
                                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                                            fontSize: 15,
                                                                        }}>
                                                                        BY Distance (USDT)
                                                                    </Text>
                                                                </View>
                                                                <View style={{ marginTop: hp(1), flexDirection: 'row', alignItems: 'center' }}>
                                                                    <TextInput
                                                                        placeholder="Enter Price"
                                                                        keyboardType="decimal-pad"
                                                                        placeholderTextColor={
                                                                            Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                                                                        }
                                                                        style={[
                                                                            styles.inputbox_takeProfit_Quantity,
                                                                            {
                                                                                backgroundColor:
                                                                                    Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4,
                                                                                color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                                                paddingRight: 40,
                                                                            },
                                                                        ]}
                                                                        maxLength={MaxLengthPrice_trailing_stop()}
                                                                        onChangeText={handlePriceChange_trailing_stop}
                                                                        value={trailing_stop}
                                                                        returnKeyType="done"
                                                                    />
                                                                    <TouchableOpacity
                                                                        onPress={() => {
                                                                            setTrailing_stop('');
                                                                        }}
                                                                        style={{
                                                                            position: 'absolute',
                                                                            right: wp(0.6),
                                                                            top: '50%',
                                                                            transform: [{ translateY: -22 }],
                                                                            zIndex: 1,
                                                                        }}>
                                                                        <Image source={ImagePath.eraser} style={[styles.erasericon, { tintColor: Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray }]} />
                                                                    </TouchableOpacity>
                                                                </View>

                                                                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: hp(2), }}>
                                                                    <TouchableOpacity onPress={() => ActivationPrice()}>
                                                                        <Image
                                                                            source={limit_TS ? ImagePath.checkfill : ImagePath.checkoutline}
                                                                            style={{ width: wp(4), height: hp(2), resizeMode: 'contain' }}
                                                                        />
                                                                    </TouchableOpacity>
                                                                    <Text
                                                                        style={{
                                                                            color:
                                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                                            fontSize: 15, marginLeft: wp(2)
                                                                        }}>
                                                                        Activation Price
                                                                    </Text>
                                                                </View>

                                                                {limit_TS && (
                                                                    <View style={{ marginTop: hp(2), }} >
                                                                        <TextInput
                                                                            placeholder="Price "
                                                                            keyboardType="decimal-pad"
                                                                            placeholderTextColor={
                                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                                                                            }
                                                                            style={[
                                                                                styles.inputbox_takeProfit_Quantity,
                                                                                {
                                                                                    backgroundColor:
                                                                                        Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4,
                                                                                    color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                                                    paddingRight: 40,
                                                                                },
                                                                            ]}
                                                                            maxLength={MaxLengthPrice_trailing_stop_price()}
                                                                            onChangeText={handlePriceChange_trailing_stop_limit}
                                                                            value={trailing_stop_price}
                                                                            returnKeyType="done"
                                                                        />
                                                                    </View>
                                                                )}
                                                                <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: hp(2) }}>
                                                                    <TouchableOpacity onPress={() => { Add_TP_Confirm() }} style={{ backgroundColor: ColorPath.lightgreen, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                                                                        <Text style={{ color: ColorPath.darkblack }}>Confirm</Text>
                                                                    </TouchableOpacity>
                                                                    <TouchableOpacity onPress={() => { Keyboard.dismiss(); setModal_TS(false); }} style={{ backgroundColor: Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                                                                        <Text style={{ color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }}>Cancel</Text>
                                                                    </TouchableOpacity>
                                                                </View>
                                                            </View>
                                                        </KeyboardAvoidingView>
                                                    </Modal>
                                                </ScrollView>
                                            </View>
                                        </SafeAreaView>

                                        <SafeAreaView style={{ backgroundColor: Theme == 'Dark' ? ColorPath.blue : ColorPath.white }}>
                                            <View style={{ flex: 1, paddingHorizontal: wp(4), paddingVertical: hp(1) }}>
                                                <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                                                    <Modal
                                                        animationType="slide"
                                                        transparent={true}
                                                        visible={modal_close_by}
                                                        onRequestClose={() => {
                                                            setModal_close_by(!modal_close_by);
                                                        }}>
                                                        <TouchableOpacity
                                                            activeOpacity={0.8}
                                                            style={{ flex: 1, opacity: 0.5, backgroundColor: 'black' }}
                                                            onPress={() => {
                                                                setModal_close_by(!modal_close_by);

                                                            }}></TouchableOpacity>
                                                        {toast !== "" && (
                                                            <View style={{
                                                                backgroundColor: ColorPath.lightgreen, top: hp(7.5),
                                                                position: "absolute",
                                                                alignSelf: "center",
                                                                paddingHorizontal: 20,
                                                                paddingVertical: 10,
                                                                borderRadius: 8,
                                                                zIndex: 9999
                                                            }}>
                                                                <Text style={{ fontSize: 12, color: ColorPath.darkblack }}>{toast}</Text>
                                                            </View>
                                                        )}
                                                        <KeyboardAvoidingView
                                                            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                                                        >
                                                            <View
                                                                style={[
                                                                    styles.modalViewModiFy,
                                                                    {
                                                                        backgroundColor:
                                                                            Theme === 'Dark' ? ColorPath.modal_background_dark : ColorPath.white,
                                                                    },
                                                                ]}>
                                                                <Text
                                                                    style={[
                                                                        styles.title,
                                                                        {
                                                                            color: Theme === 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                                            fontSize: 18,
                                                                        },
                                                                    ]}>
                                                                    Position Close
                                                                </Text>
                                                                <View style={[styles.infoRow, { marginTop: hp(2), borderBottomWidth: 1, borderBottomColor: Theme == 'Dark' ? ColorPath.borderDark : ColorPath.borderLight }]}>
                                                                    <View>
                                                                        <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Quantity</Text>
                                                                        <Text style={[styles.value, { color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray, marginTop: hp(0.5) }]}>{truncateDecimal(
                                                                            parseFloat(position_item?.size),
                                                                            position_item?.qty_decimal,
                                                                        ).toFixed(position_item?.qty_decimal)}</Text>
                                                                    </View>
                                                                    <View style={{ alignItems: 'center' }}>
                                                                        <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Entry Price</Text>
                                                                        <Text style={[styles.value, { color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray, marginTop: hp(0.5) }]}>{truncateDecimal(
                                                                            parseFloat(position_item?.entry_price),
                                                                            position_item?.price_decimal,
                                                                        ).toFixed(position_item?.price_decimal)}</Text>
                                                                    </View>
                                                                    <View style={{ alignItems: 'flex-end' }}>
                                                                        <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Mark Price</Text>
                                                                        <Text style={[styles.value, { color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray, marginTop: hp(0.5) }]}>{position_item?.mark_price}</Text>
                                                                    </View>
                                                                </View>
                                                                <View
                                                                    style={{
                                                                        marginTop: hp(1.5),
                                                                        flexDirection: 'row',
                                                                    }}>

                                                                    <View>
                                                                        <TouchableOpacity
                                                                            activeOpacity={0.8}
                                                                            style={{
                                                                                alignItems: 'center', paddingVertical: hp(0.4),
                                                                                paddingHorizontal: wp(1.8),
                                                                            }}
                                                                            onPress={() => {
                                                                                onclick_limit_close();
                                                                                // if (!clicked_market_close) {
                                                                                //     setClicked_market_close(true);
                                                                                //     setClicked_limit_close(false);
                                                                                // }
                                                                            }}
                                                                        // disabled={clicked_market_close}
                                                                        >
                                                                            <Text
                                                                                style={{
                                                                                    color:
                                                                                        Theme == 'Dark'
                                                                                            ? limit_close == 1
                                                                                                ? ColorPath.white
                                                                                                : ColorPath.lightgray2
                                                                                            : limit_close == 1
                                                                                                ? ColorPath.darkblack
                                                                                                : ColorPath.lightgray2,
                                                                                    fontFamily: FontPath.Poppins_Medium,
                                                                                    fontWeight: '400',
                                                                                    textAlign: 'center',
                                                                                    fontSize: 15,
                                                                                    marginHorizontal: limit_close == 0 ? 0 : wp(0.7), marginRight: wp(2)
                                                                                }}>
                                                                                Market Close
                                                                            </Text>
                                                                        </TouchableOpacity>
                                                                        <Image
                                                                            source={ImagePath.yellowline}
                                                                            style={{
                                                                                width: wp(8),
                                                                                height: hp(4),
                                                                                resizeMode: 'contain',
                                                                                marginTop: hp(-1.5),
                                                                                marginLeft: wp(8),
                                                                                tintColor:
                                                                                    Theme == 'Dark'
                                                                                        ? limit_close == 1
                                                                                            ? ColorPath.lightgreen
                                                                                            : ColorPath.modal_background_dark
                                                                                        : limit_close == 1
                                                                                            ? ColorPath.lightgreen
                                                                                            : ColorPath.white,
                                                                            }}
                                                                        />
                                                                    </View>
                                                                    <View>
                                                                        <TouchableOpacity
                                                                            activeOpacity={0.8}
                                                                            style={{
                                                                                alignItems: 'center', paddingVertical: hp(0.4),
                                                                            }}
                                                                            onPress={() => {
                                                                                setLimit_close(2);
                                                                                // if (!clicked_limit_close) {
                                                                                //     setClicked_limit_close(true);
                                                                                //     setClicked_market_close(false);
                                                                                // }
                                                                            }}
                                                                        // disabled={clicked_limit_close}
                                                                        >
                                                                            <Text
                                                                                style={{
                                                                                    color:
                                                                                        Theme == 'Dark'
                                                                                            ? limit_close == 2
                                                                                                ? ColorPath.white
                                                                                                : ColorPath.lightgray2
                                                                                            : limit_close == 2
                                                                                                ? ColorPath.darkblack
                                                                                                : ColorPath.lightgray2,
                                                                                    fontFamily: FontPath.Poppins_Medium,
                                                                                    fontWeight: '400',
                                                                                    textAlign: 'center',
                                                                                    fontSize: 15,
                                                                                    marginHorizontal: limit_close == 0 ? 0 : wp(0.7), marginRight: wp(2)
                                                                                }}>
                                                                                Limit Close
                                                                            </Text>
                                                                        </TouchableOpacity>
                                                                        <Image
                                                                            source={ImagePath.yellowline}
                                                                            style={{
                                                                                width: wp(8),
                                                                                height: hp(4),
                                                                                resizeMode: 'contain',
                                                                                marginLeft: wp(6),
                                                                                marginTop: hp(-1.5),
                                                                                tintColor:
                                                                                    Theme == 'Dark'
                                                                                        ? limit_close == 2
                                                                                            ? ColorPath.lightgreen
                                                                                            : ColorPath.modal_background_dark
                                                                                        : limit_close == 2
                                                                                            ? ColorPath.lightgreen
                                                                                            : ColorPath.white,
                                                                            }}
                                                                        />
                                                                    </View>
                                                                </View>
                                                                <View>{limit_close == 1 ? Market_Close() : Limit_Close()}</View>
                                                            </View>
                                                        </KeyboardAvoidingView>
                                                    </Modal>
                                                </ScrollView>
                                            </View>
                                        </SafeAreaView>
                                        <View
                                            style={{
                                                flex: 1,
                                                backgroundColor: 'rgba(0,0,0,0.5)',
                                                justifyContent: 'flex-end',
                                            }}
                                        >
                                            <View
                                                style={{ flex: 1, backgroundColor: Theme === "Dark" ? ColorPath.blue : ColorPath.white, opacity: 0.3 }}
                                            // onPress={() => setModal_visible_position_details(false)}
                                            />

                                            <View
                                                style={{
                                                    backgroundColor: Theme === "Dark" ? ColorPath.bluedark : ColorPath.white,
                                                    paddingHorizontal: wp(4),
                                                    paddingTop: hp(2),
                                                    paddingBottom: hp(3),
                                                    borderTopLeftRadius: 18,
                                                    borderTopRightRadius: 18,
                                                }}
                                            >
                                                <View style={{ marginTop: hp(1) }}>
                                                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: hp(2), }}>
                                                        <View style={{ flexDirection: "row", alignItems: "center", flex: 1 }}>
                                                            <Text style={{
                                                                fontSize: 20,
                                                                fontWeight: "600",
                                                                color: Theme === "Dark" ? ColorPath.white : ColorPath.darkblack
                                                            }}>
                                                                {position_item?.symbol}
                                                            </Text>

                                                            <View style={{
                                                                backgroundColor: position_item?.side === 'Buy'
                                                                    ? (Theme === 'Dark' ? '#162823' : '#defcf2')
                                                                    : (Theme === 'Dark' ? '#312020' : '#feeaea'),
                                                                paddingHorizontal: 10,
                                                                paddingVertical: 3,
                                                                borderRadius: 6,
                                                                marginLeft: 10
                                                            }}>
                                                                <Text style={{
                                                                    color: position_item?.side
                                                                        === "Buy" ? Theme === 'Dark' ? ColorPath.green : ColorPath.light_green : Theme === 'Dark'
                                                                        ? ColorPath.red : ColorPath.light_red, fontSize: 12
                                                                }}>
                                                                    {position_item?.side === "Buy" ? "Long" : "Short"}
                                                                </Text>
                                                            </View>

                                                            <View style={{
                                                                backgroundColor: Theme === "Dark" ? ColorPath.blue : ColorPath.lightgray4,
                                                                paddingHorizontal: 10,
                                                                paddingVertical: 3,
                                                                borderRadius: 6,
                                                                marginLeft: 8
                                                            }}>
                                                                <Text style={{ color: Theme === "Dark" ? "#fff" : "#000", fontSize: 12 }}>
                                                                    Cross {position_item?.leverage}x
                                                                </Text>
                                                            </View>
                                                        </View>
                                                        {/* <View style={{ flex: 1, alignItems: 'flex-end' }}>
                                                            <TouchableOpacity style={{ width: wp(5), height: hp(2.5), }} onPress={() => {
                                                                handleSharePress(item);
                                                            }}>
                                                                <Image source={ImagePath.share_icon} style={{ width: wp(5), height: hp(2.5), resizeMode: 'contain', tintColor: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }} />
                                                            </TouchableOpacity>
                                                        </View> */}
                                                    </View>

                                                    {[
                                                        ["Position Size", position_item?.size],
                                                        ["Entry Price", position_item?.entry_price],
                                                        ["Mark Price", position_item?.mark_price],
                                                        ["Estimated Liq. Price", margin_mode == 'REGULAR_MARGIN' ? '--' : position_item?.liq_price],
                                                        ["Value", position_item?.position_value],
                                                    ].map(([label, value], index) => (
                                                        <View
                                                            key={index}
                                                            style={{
                                                                flexDirection: "row",
                                                                justifyContent: "space-between",
                                                                marginBottom: hp(1.2),
                                                            }}
                                                        >
                                                            <Text style={{ color: Theme === "Dark" ? "#999" : "#000" }}>{label}</Text>
                                                            <Text style={{ color: Theme === "Dark" ? "#fff" : "#000" }}>{value}</Text>
                                                        </View>
                                                    ))}

                                                    <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: hp(1.2) }}>
                                                        <Text style={{ color: Theme === "Dark" ? "#999" : "#000" }}>Unrealized P&L (%)</Text>
                                                        <Text style={{
                                                            color: unrealised_Pnl_value_details >= 0
                                                                ? (Theme === 'Dark' ? ColorPath.green : ColorPath.light_green)
                                                                : (Theme === 'Dark' ? ColorPath.red : ColorPath.light_red),
                                                        }}>
                                                            {Number(unrealised_Pnl_value_details).toFixed(4)} USDT ({Number(unrealised_Pnl_pc_details).toFixed(4)}%)
                                                        </Text>
                                                    </View>

                                                    <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: hp(1.2) }}>
                                                        <Text style={{ color: Theme === "Dark" ? "#999" : "#000" }}>Realized P&L</Text>
                                                        <Text style={{
                                                            color: parseFloat(position_item?.curRealised_pnl) >= 0 ? (Theme === 'Dark' ? ColorPath.green : ColorPath.light_green)
                                                                : (Theme === 'Dark' ? ColorPath.red : ColorPath.light_red),
                                                        }}>
                                                            {position_item?.curRealised_pnl} USDT
                                                        </Text>
                                                    </View>

                                                    {/* <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: hp(1.2) }}>
                                                        <Text style={{ color: Theme === "Dark" ? "#999" : "#000" }}>Breakeven Price</Text>
                                                        <Text style={{ color: Theme === "Dark" ? "#fff" : "#000" }}>
                                                            {position_item?.breakeven_price}
                                                        </Text>
                                                    </View> */}

                                                    <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: hp(1.2) }}>
                                                        <Text style={{ color: Theme === "Dark" ? "#999" : "#000" }}>IM</Text>
                                                        <Text style={{ color: Theme === "Dark" ? "#fff" : "#000" }}>
                                                            {position_item?.position_balance} USDT
                                                        </Text>
                                                    </View>

                                                    <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: hp(2) }}>
                                                        <Text style={{ color: Theme === "Dark" ? "#999" : "#000" }}>MM</Text>
                                                        <Text style={{ color: Theme === "Dark" ? "#fff" : "#000" }}>
                                                            {position_item?.position_mm} USDT
                                                        </Text>
                                                    </View>

                                                    <TouchableOpacity onPress={() => { setTPSL_Funtion(item) }} style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: hp(2) }}>
                                                        <Text style={{ color: Theme === "Dark" ? "#999" : "#000" }}>TP/SL</Text>
                                                        <Text style={{ color: Theme === "Dark" ? "#999" : "#000" }}>
                                                            Set TP/SL {''}
                                                            <Image source={ImagePath.angleleft1} style={{ height: hp(1), width: wp(2), resizeMode: 'contain', tintColor: Theme == 'Dark' ? "#999" : ColorPath.darkblack }} />
                                                        </Text>
                                                    </TouchableOpacity>

                                                    <TouchableOpacity onPress={() => { setTrailingStop(item) }} style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: hp(2) }}>
                                                        <Text style={{ color: Theme === "Dark" ? "#999" : "#000" }}>Trailing Stop</Text>
                                                        <Text style={{ color: Theme === "Dark" ? "#999" : "#000" }}>
                                                            Set Trailing Stop {''}
                                                            <Image source={ImagePath.angleleft1} style={{ height: hp(1), width: wp(2), resizeMode: 'contain', tintColor: Theme == 'Dark' ? "#999" : ColorPath.darkblack }} />
                                                        </Text>
                                                    </TouchableOpacity>
                                                    <TouchableOpacity onPress={() => { setCloseBy(item) }} style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: hp(2) }}>
                                                        <Text style={{ color: Theme === "Dark" ? "#999" : "#000" }}>Close BY</Text>
                                                        <Text style={{ color: Theme === "Dark" ? "#999" : "#000" }}>
                                                            Close BY {''}
                                                            <Image source={ImagePath.angleleft1} style={{ height: hp(1), width: wp(2), resizeMode: 'contain', tintColor: Theme == 'Dark' ? "#999" : ColorPath.darkblack }} />
                                                        </Text>
                                                    </TouchableOpacity>
                                                    <TouchableOpacity
                                                        style={{
                                                            width: "100%",
                                                            height: hp(6),
                                                            borderRadius: 10,
                                                            borderWidth: 1,
                                                            borderColor: Theme === "Dark" ? ColorPath.borderDark : ColorPath.borderLight,
                                                            justifyContent: "center",
                                                            alignItems: "center",
                                                            marginTop: hp(2)
                                                        }}
                                                        onPress={() => {
                                                            setModal_visible_position_details(false)
                                                        }}
                                                    >
                                                        <Text style={{ color: Theme === "Dark" ? "#fff" : "#000", fontSize: 16, fontWeight: "500" }}>
                                                            Cancel
                                                        </Text>
                                                    </TouchableOpacity>
                                                </View>
                                            </View>
                                        </View>
                                    </Modal>
                                    {selectedItem && (
                                        <ViewShot
                                            ref={viewShotRef}
                                            options={{ format: "png", quality: 1 }}
                                            style={{ position: "absolute", top: -9999 }}
                                        >
                                            <ImageBackground
                                                source={ImagePath.bg_image}
                                                style={{
                                                    width: 1200,
                                                    height: 1800,
                                                    paddingTop: 70,
                                                    // paddingHorizontal: 70
                                                }}
                                                imageStyle={{ resizeMode: 'contain' }}
                                            >

                                                {/* Logo + Futures text */}
                                                {/* <Image source={ImagePath.logo} style={{ width: 260, height: 80, resizeMode: "contain" }} />
                                                <Text style={{ color: "#08D787", fontSize: 42, marginTop: -10, fontWeight: "700" }}>
                                                    FUTURES
                                                </Text> */}

                                                {/* User ID */}
                                                {/* <View style={{ flexDirection: "row", alignItems: "center", marginTop: 40 }}>
                                                    <Image source={ImagePath.user_icon} style={{ width: 55, height: 55, marginRight: 15 }} />
                                                    <Text style={{ color: "#CFCFCF", fontSize: 36, fontWeight: "600" }}>
                                                        {userId}
                                                    </Text>
                                                </View> */}

                                                <View style={{ paddingHorizontal: 117 }}>
                                                    <Text style={{ color: "#fff", fontSize: 80, fontWeight: "900", marginTop: hp(45) }}>
                                                        {selectedItem?.symbol}
                                                    </Text>

                                                    <View
                                                        style={{
                                                            backgroundColor: selectedItem?.side == 'Buy' ? '#162823' : '#312020',
                                                            paddingHorizontal: 35,
                                                            paddingVertical: 10,
                                                            alignSelf: "flex-start",
                                                            borderRadius: 16,
                                                            marginTop: 20
                                                        }}
                                                    >
                                                        <Text style={{ color: selectedItem?.side == 'Buy' ? ColorPath.green : ColorPath.red, fontSize: 32, fontWeight: "700" }}>
                                                            {selectedItem?.side == 'Buy' ? 'LONG' : 'SHORT'} {selectedItem?.leverage}x
                                                        </Text>
                                                    </View>

                                                    <Text style={{ color: "#D0D0D0", fontSize: 50, marginTop: hp(12) }}>
                                                        ROI P&L
                                                    </Text>

                                                    <Text
                                                        style={{
                                                            color: selectedUnrealisedPnlValue < 0 ? ColorPath.red : ColorPath.green,
                                                            fontSize: 80,
                                                            fontWeight: "700",
                                                            marginTop: 15
                                                        }}
                                                    >
                                                        {Number(selectedUnrealisedPnlPc).toFixed(4)}%
                                                    </Text>

                                                    <Text style={{ color: "#AFAFAF", fontSize: 50, marginTop: 80 }}>Entry Price</Text>
                                                    <Text style={{ color: "#FFFFFF", fontSize: 65, fontWeight: "700", marginTop: 12 }}>
                                                        {selectedItem?.entry_price}
                                                    </Text>

                                                    <Text style={{ color: "#AFAFAF", fontSize: 50, marginTop: 80 }}>Last Traded Price</Text>
                                                    <Text style={{ color: "#FFFFFF", fontSize: 65, fontWeight: "700", marginTop: 12 }}>
                                                        {selectedItem?.mark_price}
                                                    </Text>
                                                </View>
                                                <View
                                                    style={{
                                                        position: "absolute",
                                                        bottom: 0,
                                                        width: "100%",
                                                        backgroundColor: "#F3F4F6",
                                                        borderTopLeftRadius: 40,
                                                        borderTopRightRadius: 40,
                                                        paddingVertical: 40,
                                                        paddingHorizontal: 50,
                                                        flexDirection: "row",
                                                        justifyContent: "space-between",
                                                        alignItems: "center"
                                                    }}
                                                >
                                                    <View style={{ marginLeft: 40 }}>
                                                        {/* <Text style={{ fontSize: 32, color: "#000", }}>
                                                            Join and claim over $5000 in bonuses !
                                                        </Text> */}

                                                        <Text style={{ color: ColorPath.darkblack, fontSize: 50, fontWeight: "900", marginTop: 10, marginLeft: 42 }}>
                                                            Referral Code : {referralCode}
                                                        </Text>
                                                    </View>

                                                    <QRCode
                                                        value={referralLink}
                                                        size={160}
                                                        backgroundColor="transparent"
                                                    />
                                                </View>
                                            </ImageBackground>
                                        </ViewShot>
                                    )}
                                    {selectedItem && (
                                        <ViewShot
                                            ref={viewShotUsdtRef}
                                            options={{ format: 'png', quality: 1 }}
                                            style={{ position: 'absolute', top: -9999 }}
                                        >
                                            <ImageBackground
                                                source={ImagePath.bg_image}
                                                style={{
                                                    width: 1200,
                                                    height: 1800,
                                                    paddingTop: 70,
                                                }}
                                                imageStyle={{ resizeMode: 'contain' }}
                                            >
                                                <View style={{ paddingHorizontal: 117 }}>
                                                    <Text style={{ color: '#fff', fontSize: 80, fontWeight: '900', marginTop: hp(45) }}>
                                                        {selectedItem?.symbol}
                                                    </Text>

                                                    <View
                                                        style={{
                                                            backgroundColor: selectedItem?.side == 'Buy' ? '#162823' : '#312020',
                                                            paddingHorizontal: 35,
                                                            paddingVertical: 10,
                                                            alignSelf: 'flex-start',
                                                            borderRadius: 16,
                                                            marginTop: 20,
                                                        }}
                                                    >
                                                        <Text style={{ color: selectedItem?.side == 'Buy' ? ColorPath.green : ColorPath.red, fontSize: 32, fontWeight: '700' }}>
                                                            {selectedItem?.side == 'Buy' ? 'LONG' : 'SHORT'} {selectedItem?.leverage}x
                                                        </Text>
                                                    </View>

                                                    <Text style={{ color: '#D0D0D0', fontSize: 50, marginTop: hp(12) }}>
                                                        Realized P&L (USDT)
                                                    </Text>

                                                    <Text
                                                        style={{
                                                            color: selectedUnrealisedPnlValue < 0 ? ColorPath.red : ColorPath.green,
                                                            fontSize: 80,
                                                            fontWeight: '700',
                                                            marginTop: 15,
                                                        }}
                                                    >
                                                        {Number(selectedUnrealisedPnlValue).toFixed(4)}
                                                    </Text>

                                                    <Text style={{ color: '#AFAFAF', fontSize: 50, marginTop: 80 }}>Entry Price</Text>
                                                    <Text style={{ color: '#FFFFFF', fontSize: 65, fontWeight: '700', marginTop: 12 }}>
                                                        {selectedItem?.entry_price}
                                                    </Text>

                                                    <Text style={{ color: '#AFAFAF', fontSize: 50, marginTop: 80 }}>Last Traded Price</Text>
                                                    <Text style={{ color: '#FFFFFF', fontSize: 65, fontWeight: '700', marginTop: 12 }}>
                                                        {selectedItem?.mark_price}
                                                    </Text>
                                                </View>
                                                <View
                                                    style={{
                                                        position: 'absolute',
                                                        bottom: 0,
                                                        width: '100%',
                                                        backgroundColor: '#F3F4F6',
                                                        borderTopLeftRadius: 40,
                                                        borderTopRightRadius: 40,
                                                        paddingVertical: 40,
                                                        paddingHorizontal: 50,
                                                        flexDirection: 'row',
                                                        justifyContent: 'space-between',
                                                        alignItems: 'center',
                                                    }}
                                                >
                                                    <View style={{ marginLeft: 40 }}>
                                                        <Text style={{ color: ColorPath.darkblack, fontSize: 50, fontWeight: '900', marginTop: 10, marginLeft: 42 }}>
                                                            Referral Code : {referralCode}
                                                        </Text>
                                                    </View>

                                                    <QRCode
                                                        value={referralLink}
                                                        size={160}
                                                        backgroundColor="transparent"
                                                    />
                                                </View>
                                            </ImageBackground>
                                        </ViewShot>
                                    )}
                                </TouchableOpacity>
                            );
                        })}
                    </>
                )
                }

                <Modal
                    visible={sharePreviewVisible}
                    transparent
                    animationType="slide"
                    onRequestClose={() => setSharePreviewVisible(false)}
                >
                    <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' }}>
                        <View
                            style={{
                                backgroundColor: Theme === 'Dark' ? ColorPath.blue : ColorPath.white,
                                borderTopLeftRadius: 24,
                                borderTopRightRadius: 24,
                                paddingTop: hp(2),
                                paddingBottom: hp(3),
                            }}
                        >
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: wp(5), marginBottom: hp(1.5) }}>
                                <Text style={{ color: Theme === 'Dark' ? ColorPath.white : ColorPath.darkblack, fontSize: 34, fontWeight: '700' }}>P&L Share</Text>
                                <TouchableOpacity onPress={() => setSharePreviewVisible(false)}>
                                    <Text style={{ color: Theme === 'Dark' ? ColorPath.white : ColorPath.darkblack, fontSize: 34, lineHeight: 38 }}>x</Text>
                                </TouchableOpacity>
                            </View>
                            {(sharePreviewLoading && !sharePreviewLoaderShown) ? (
                                <View style={{ alignItems: 'center', justifyContent: 'center', height: hp(48) }}>
                                    <ActivityIndicator size="large" color={ColorPath.lightgreen} />
                                    <Text style={{ color: Theme === 'Dark' ? ColorPath.white : ColorPath.darkblack, marginTop: 16, fontSize: 18 }}>Generating image...</Text>
                                </View>
                            ) : (
                                <>
                                    <ScrollView
                                        horizontal
                                        pagingEnabled
                                        showsHorizontalScrollIndicator={false}
                                        onMomentumScrollEnd={onSharePreviewScrollEnd}
                                    >
                                        {sharePreviewImages.map((img) => (
                                            <View key={img.id} style={{ width: wp(100), alignItems: 'center' }}>
                                                <Image
                                                    source={{ uri: img.uri }}
                                                    style={{ width: wp(84), height: hp(48), borderRadius: 18, backgroundColor: Theme === 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4 }}
                                                    resizeMode="contain"
                                                />
                                            </View>
                                        ))}
                                    </ScrollView>

                                    <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: hp(1.5), marginBottom: hp(2) }}>
                                        {sharePreviewImages.map((_, idx) => (
                                            <View
                                                key={idx}
                                                style={{
                                                    width: 6,
                                                    height: 6,
                                                    borderRadius: 4,
                                                    marginHorizontal: 4,
                                                    backgroundColor: sharePreviewIndex === idx ? ColorPath.lightgreen : (Theme === 'Dark' ? '#3B4350' : '#C7CDD6'),
                                                }}
                                            />
                                        ))}
                                    </View>
                                </>
                            )}
                            <View style={{ flexDirection: 'row', paddingHorizontal: wp(5), gap: wp(3) }}>
                                <TouchableOpacity
                                    style={{ flex: 1, height: hp(5.8), borderRadius: 10, borderWidth: 1, borderColor: Theme === 'Dark' ? ColorPath.borderDark : ColorPath.borderLight, alignItems: 'center', justifyContent: 'center' }}
                                    onPress={() => setSharePreviewVisible(false)}
                                >
                                    <Text style={{ color: Theme === 'Dark' ? ColorPath.white : ColorPath.darkblack, fontSize: 16, fontWeight: '600' }}>Cancel</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={{ flex: 1, height: hp(5.8), borderRadius: 10, backgroundColor: ColorPath.lightgreen, alignItems: 'center', justifyContent: 'center' }}
                                    onPress={shareSelectedPreview}
                                >
                                    <Text style={{ color: ColorPath.darkblack, fontSize: 16, fontWeight: '700' }}>Share</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </Modal>
            </View >
        );
    }

    const OpenOrder = () => {
        const changeModalVisibility_Opne = bool => {
            setIsModalVisible_Open(bool);
        };

        const Option_open_Order = [
            { id: 1, title: 'Limit Order', value: 'order' },
            { id: 2, title: 'TP/SL', value: 'tpslOrder' },
            { id: 3, title: 'Trailing Stop', value: 'trailingStop' },
        ];

        const onPressItemOpen = (OptionList, token) => {
            setSelectData_Open(OptionList.title);
            changeModalVisibility_Opne(false);
            if (OptionList.title === 'Limit Order') {
                setSelectData_Open(OptionList.title);
                Get_Open_Orders(token);
            }
            if (OptionList.title === 'TP/SL') {
                setSelectData_Open(OptionList.title);
                Get_Open_Orders_TP(token);
            }
            if (OptionList.title === 'Trailing Stop') {
                setSelectData_Open(OptionList.title);
                Get_Open_Orders_Trailing(token);
            }
        };

        const openDropdown_open = () => {
            if (buttonRef_open.current) {
                buttonRef_open.current.measureInWindow((x, y, width, height) => {
                    setButtonCoords_open({ x, y: y + height });
                    changeModalVisibility_Opne(true);
                });
            }
        };
        const OpenOrder_Options = Option_open_Order.map((item, index) => {
            return (
                <TouchableOpacity
                    onPress={() => {
                        onPressItemOpen(item, token);
                    }}
                    key={index}
                    style={{ paddingVertical: hp(1) }}>
                    <Text
                        style={{
                            color:
                                Theme == 'Dark'
                                    ? item?.title === selectData_Open
                                        ? ColorPath.lightgreen
                                        : ColorPath.white
                                    : item?.title === selectData_Open
                                        ? ColorPath.lightgreen
                                        : ColorPath.darkblack,
                            fontSize: 15,
                            width: wp(51),
                            textAlign: 'center',
                        }}>
                        {item?.title}
                    </Text>
                </TouchableOpacity>
            );
        });

        return (
            <View style={{ marginBottom: hp(30) }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: hp(-0.3), }}>
                    {token ? (
                        <>
                            {/* <TouchableOpacity
                                ref={buttonRef_open}
                                onPress={() => {
                                    openDropdown_open();
                                }}
                                style={{
                                    backgroundColor:
                                        Theme == 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4,
                                    borderRadius: 5,
                                    width: wp(33),
                                    paddingVertical: hp(0.8),
                                    alignItems: 'center',
                                    flexDirection: 'row',
                                    paddingHorizontal: wp(3),

                                }}>
                                <View style={{ alignItems: 'flex-end', flex: 1.3 }}>
                                    <Text
                                        style={{
                                            color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                            fontSize: 10,
                                        }}>
                                        {selectData_Open}
                                    </Text>
                                </View>
                                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                                    <Image
                                        source={isModalVisible_Open ? ImagePath.uparrow : ImagePath.Downaero}
                                        style={{
                                            tintColor:
                                                Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray,
                                            width: wp(2),
                                            height: hp(1),
                                            resizeMode: 'contain',
                                        }}
                                    />
                                </View>
                            </TouchableOpacity> */}
                        </>
                    ) : (
                        <>
                        </>
                    )}
                    {selectData_Open === "Limit Order" && openOrderData?.length > 0 && (
                        <View style={{ alignItems: 'flex-end', flex: 1, marginTop: hp(1) }}>
                            <TouchableOpacity
                                // onPress={() => Cancel_All(selectData_Open, token)}
                                onPress={() => {
                                    Alert.alert(
                                        "Confirm",
                                        "Are you sure you want to cancel all orders?",
                                        [
                                            {
                                                text: "No",
                                                style: "cancel"
                                            },
                                            {
                                                text: "Yes",
                                                onPress: () => Cancel_All(selectData_Open, token)
                                            }
                                        ]
                                    );
                                }}

                                style={[
                                    styles.cancelbutton,
                                    {
                                        backgroundColor:
                                            Theme == 'Dark'
                                                ? ColorPath.bluedark
                                                : ColorPath.lightgray4,
                                    },
                                ]}>
                                <Text
                                    style={[
                                        styles.buttontextCancel,
                                        {
                                            color:
                                                Theme == 'Dark'
                                                    ? ColorPath.white
                                                    : ColorPath.darkblack,
                                        },
                                    ]}>
                                    Cancel All
                                </Text>
                            </TouchableOpacity>
                        </View>
                    )}

                    {selectData_Open === "TP/SL" && openOrderData_TP?.length > 0 && (
                        <TouchableOpacity
                            onPress={() => { setModalVisibleWarning(true) }}
                            style={[
                                styles.cancelbutton,
                                {
                                    backgroundColor:
                                        Theme == 'Dark'
                                            ? ColorPath.bluedark
                                            : ColorPath.lightgray4,
                                },
                            ]}>
                            <Text
                                style={[
                                    styles.buttontextCancel,
                                    {
                                        color:
                                            Theme == 'Dark'
                                                ? ColorPath.white
                                                : ColorPath.darkblack,
                                    },
                                ]}>
                                Cancel All
                            </Text>
                        </TouchableOpacity>
                    )}

                    {selectData_Open === "Trailing Stop" && openOrderData_trailing?.length > 0 && (
                        <TouchableOpacity
                            onPress={() => { setModalVisibleWarning(true) }}
                            style={[
                                styles.cancelbutton,
                                {
                                    backgroundColor:
                                        Theme == 'Dark'
                                            ? ColorPath.bluedark
                                            : ColorPath.lightgray4,
                                },
                            ]}>
                            <Text
                                style={[
                                    styles.buttontextCancel,
                                    {
                                        color:
                                            Theme == 'Dark'
                                                ? ColorPath.white
                                                : ColorPath.darkblack,
                                    },
                                ]}>
                                Cancel All
                            </Text>
                        </TouchableOpacity>
                    )}

                </View>

                {selectData_Open === "Limit Order" && (
                    <>
                        {openOrderData?.length === 0 ? (
                            <>
                                {token ? (<>
                                    <View
                                        style={{
                                            justifyContent: 'center',
                                            alignItems: 'center',
                                            marginTop: hp(8),
                                        }}>
                                        <Image
                                            source={
                                                Theme === 'Dark'
                                                    ? ImagePath.searchiconlight
                                                    : ImagePath.searchicondark
                                            }
                                            style={styles.iconseacrh}
                                        />
                                        <Text style={{ color: ColorPath.lightgray2, fontSize: 14, marginTop: hp(1) }}>
                                            No open orders.
                                        </Text>
                                    </View>
                                </>) : (
                                    <>
                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'flex-end',
                                                flex: 1,
                                                justifyContent: 'space-between',
                                                marginTop: hp(8), paddingHorizontal: wp(2)
                                            }}>
                                            <TouchableOpacity
                                                onPress={() => {
                                                    navigation.navigate('SignUp');
                                                }}
                                                style={[
                                                    styles.Withdrawbuttons,
                                                    {
                                                        backgroundColor:
                                                            Theme == 'Dark'
                                                                ? ColorPath.bluedark
                                                                : ColorPath.lightgray4,
                                                    },
                                                ]}>
                                                <Text
                                                    style={[
                                                        styles.buttontexts,
                                                        {
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                        },
                                                    ]}>
                                                    SignUp
                                                </Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                                onPress={() => {
                                                    Keyboard.dismiss();
                                                    navigation.navigate('Login');
                                                }}
                                                style={styles.Withdrawbuttons}>
                                                <Text style={styles.buttontexts}>Login</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </>
                                )}

                            </>

                        ) : (

                            <>
                                {openOrderData?.map((item, index) => {
                                    const takeProfit =
                                        item?.take_profit && typeof item?.take_profit === "object"
                                            ? item?.take_profit?.trigger_price || "--"
                                            : item?.take_profit || "--";

                                    const stopLoss =
                                        item?.stop_loss && typeof item?.stop_loss === "object"
                                            ? item?.stop_loss?.trigger_price || "--"
                                            : item?.stop_loss || "--";
                                    return (
                                        <View key={index}>
                                            <View
                                                style={{
                                                    borderBottomWidth: 1,
                                                    borderBottomColor: Theme == 'Dark' ? ColorPath.borderDark : ColorPath.borderLight,
                                                    paddingBottom: hp(1.8),
                                                    marginTop: hp(3),
                                                }}
                                            >
                                                <View
                                                    style={{ flexDirection: "row", justifyContent: "space-between" }}
                                                >
                                                    <View style={styles.header}>
                                                        <Text
                                                            style={[
                                                                styles.symbol,
                                                                {
                                                                    color:
                                                                        Theme == "Dark"
                                                                            ? ColorPath.white
                                                                            : ColorPath.darkblack,
                                                                },
                                                            ]}
                                                        >
                                                            {item?.symbol}
                                                        </Text>
                                                        <View
                                                            style={[
                                                                styles.longTag,
                                                                {
                                                                    backgroundColor:
                                                                        item?.side === "Buy" ? Theme === 'Dark' ? ColorPath.green : ColorPath.light_green : Theme === 'Dark' ? ColorPath.red : ColorPath.light_red,
                                                                },
                                                            ]}
                                                        >
                                                            <Text style={styles.longText}>{item?.side}</Text>
                                                        </View>
                                                    </View>
                                                    <View style={{ alignItems: "flex-end" }}>
                                                        <Text
                                                            style={[
                                                                styles.pnlValue,
                                                                {
                                                                    color:
                                                                        Theme == "Dark"
                                                                            ? ColorPath.lightgray4
                                                                            : ColorPath.gray,
                                                                },
                                                            ]}
                                                        >
                                                            {item?.order_type}
                                                        </Text>
                                                    </View>
                                                </View>

                                                <Text
                                                    style={[
                                                        styles.pnlValue,
                                                        {
                                                            color:
                                                                item?.side === "Buy" ? Theme === 'Dark' ? ColorPath.green : ColorPath.light_green : Theme === 'Dark' ? ColorPath.red : ColorPath.light_red,
                                                            marginTop: hp(0.5),
                                                        },
                                                    ]}
                                                >
                                                    {item?.stop_order_type}
                                                </Text>

                                                <View style={[styles.infoRow, { marginTop: hp(1) }]}>
                                                    <View>
                                                        <Text
                                                            style={[
                                                                styles.label,
                                                                {
                                                                    color:
                                                                        Theme == "Dark"
                                                                            ? ColorPath.white
                                                                            : ColorPath.darkblack,
                                                                },
                                                            ]}
                                                        >
                                                            Order Price
                                                        </Text>
                                                        <Text
                                                            style={[
                                                                styles.value,
                                                                {
                                                                    color:
                                                                        Theme == "Dark"
                                                                            ? ColorPath.lightgray4
                                                                            : ColorPath.gray,
                                                                },
                                                            ]}
                                                        >
                                                            {truncateDecimal(
                                                                parseFloat(item?.order_price),
                                                                item?.price_decimal
                                                            ).toFixed(item?.price_decimal)}
                                                        </Text>
                                                    </View>

                                                    <View>
                                                        <Text
                                                            style={[
                                                                styles.label,
                                                                {
                                                                    color:
                                                                        Theme == "Dark"
                                                                            ? ColorPath.white
                                                                            : ColorPath.darkblack,
                                                                },
                                                            ]}
                                                        >
                                                            Order Qty
                                                        </Text>
                                                        <Text
                                                            style={[
                                                                styles.value,
                                                                {
                                                                    color:
                                                                        Theme == "Dark"
                                                                            ? ColorPath.lightgray4
                                                                            : ColorPath.gray,
                                                                },
                                                            ]}
                                                        >
                                                            {truncateDecimal(
                                                                parseFloat(item?.size),
                                                                item?.qty_decimal
                                                            ).toFixed(item?.qty_decimal)}
                                                        </Text>
                                                    </View>

                                                    <View>
                                                        <Text
                                                            style={[
                                                                styles.label,
                                                                {
                                                                    color:
                                                                        Theme == "Dark"
                                                                            ? ColorPath.white
                                                                            : ColorPath.darkblack,
                                                                },
                                                            ]}
                                                        >
                                                            Traded Qty
                                                        </Text>
                                                        <Text
                                                            style={[
                                                                styles.yellowValue,
                                                                {
                                                                    color:
                                                                        Theme == "Dark"
                                                                            ? ColorPath.lightgray4
                                                                            : ColorPath.gray,
                                                                },
                                                            ]}
                                                        >
                                                            {truncateDecimal(
                                                                parseFloat(item?.filled_qty),
                                                                item?.qty_decimal
                                                            ).toFixed(item?.qty_decimal)}
                                                        </Text>
                                                    </View>
                                                </View>

                                                {takeProfit === "--" && stopLoss === "--" ? null : (
                                                    <Text
                                                        style={[
                                                            styles.pnlValue,
                                                            {
                                                                color:
                                                                    Theme == "Dark"
                                                                        ? ColorPath.lightgray4
                                                                        : ColorPath.gray,
                                                                marginTop: hp(-0.5),
                                                            },
                                                        ]}
                                                    >
                                                        TP/SL {"   "} Entire Position:{" "}
                                                        <Text style={{ color: Theme === 'Dark' ? ColorPath.green : ColorPath.light_green, fontWeight: "600" }}>
                                                            {takeProfit}
                                                        </Text>{" "}
                                                        /{" "}
                                                        <Text style={{ color: Theme === 'Dark' ? ColorPath.red : ColorPath.light_red, fontWeight: "600" }}>
                                                            {stopLoss}
                                                        </Text>
                                                    </Text>
                                                )}
                                                {item?.stop_order_type == '' && item?.order_type.toUpperCase() == 'LIMIT' ? (
                                                    <>
                                                        <View style={[styles.buttonRow, { marginTop: takeProfit === "--" && stopLoss === "--" ? 0 : hp(1) }]}>
                                                            <TouchableOpacity
                                                                onPress={() => {
                                                                    setTPSL_Funtion_Open_Orders(item);
                                                                }}
                                                                style={[
                                                                    styles.buttonGrey,
                                                                    {
                                                                        backgroundColor:
                                                                            Theme == "Dark"
                                                                                ? ColorPath.bluedark
                                                                                : ColorPath.lightgray4, width: wp(28), alignItems: "center"
                                                                    },
                                                                ]}
                                                            >
                                                                <Text
                                                                    style={[
                                                                        styles.buttonText,
                                                                        {
                                                                            color:
                                                                                Theme == "Dark"
                                                                                    ? ColorPath.white
                                                                                    : ColorPath.darkblack,
                                                                        },
                                                                    ]}
                                                                >
                                                                    Set TP/SL
                                                                </Text>
                                                            </TouchableOpacity>

                                                            <TouchableOpacity
                                                                onPress={() => {
                                                                    setModify_Open_Orders(item);
                                                                }}
                                                                style={[
                                                                    styles.buttonOrange,
                                                                    {
                                                                        backgroundColor:
                                                                            Theme == "Dark"
                                                                                ? ColorPath.bluedark
                                                                                : ColorPath.lightgray4, width: wp(28), alignItems: "center"
                                                                    },
                                                                ]}
                                                            >
                                                                <Text
                                                                    style={[
                                                                        styles.buttonText,
                                                                        {
                                                                            color:
                                                                                Theme == "Dark"
                                                                                    ? ColorPath.white
                                                                                    : ColorPath.darkblack,
                                                                        },
                                                                    ]}
                                                                >
                                                                    ModiFy
                                                                </Text>
                                                            </TouchableOpacity>

                                                            <TouchableOpacity
                                                                onPress={() => {
                                                                    Alert.alert(
                                                                        "Confirm",
                                                                        "Are you sure you want to cancel this order?",
                                                                        [
                                                                            {
                                                                                text: "No",
                                                                                style: "cancel"
                                                                            },
                                                                            {
                                                                                text: "Yes",
                                                                                onPress: () => Cancel_order(item?.order_id, item?.symbol, token)
                                                                            }
                                                                        ]
                                                                    );
                                                                }}
                                                                style={[
                                                                    styles.buttonGrey,
                                                                    {
                                                                        backgroundColor:
                                                                            Theme == "Dark"
                                                                                ? ColorPath.bluedark
                                                                                : ColorPath.lightgray4, width: wp(28), alignItems: "center"
                                                                    },
                                                                ]}
                                                            >
                                                                <Text
                                                                    style={[
                                                                        styles.buttonText,
                                                                        {
                                                                            color:
                                                                                Theme == "Dark"
                                                                                    ? ColorPath.white
                                                                                    : ColorPath.darkblack,
                                                                        },
                                                                    ]}
                                                                >
                                                                    Cancel
                                                                </Text>
                                                            </TouchableOpacity>
                                                        </View>
                                                    </>
                                                ) : (
                                                    <>
                                                        <View style={{ flex: 1, alignItems: 'flex-end' }}>
                                                            <TouchableOpacity
                                                                onPress={() => {
                                                                    Alert.alert(
                                                                        "Confirm",
                                                                        "Are you sure you want to cancel this order?",
                                                                        [
                                                                            {
                                                                                text: "No",
                                                                                style: "cancel"
                                                                            },
                                                                            {
                                                                                text: "Yes",
                                                                                onPress: () => Cancel_order(item?.order_id, item?.symbol, token)
                                                                            }
                                                                        ]
                                                                    );
                                                                }}
                                                                style={[
                                                                    styles.buttonGrey,
                                                                    {
                                                                        backgroundColor:
                                                                            Theme == "Dark"
                                                                                ? ColorPath.bluedark
                                                                                : ColorPath.lightgray4, width: wp(28), alignItems: "center"
                                                                    },
                                                                ]}
                                                            >
                                                                <Text
                                                                    style={[
                                                                        styles.buttonText,
                                                                        {
                                                                            color:
                                                                                Theme == "Dark"
                                                                                    ? ColorPath.white
                                                                                    : ColorPath.darkblack,
                                                                        },
                                                                    ]}
                                                                >
                                                                    Cancel
                                                                </Text>
                                                            </TouchableOpacity>
                                                        </View>
                                                    </>
                                                )}
                                            </View>
                                        </View>
                                    )
                                })}
                            </>
                        )}
                    </>
                )}
                {selectData_Open === "TP/SL" && (
                    <>
                        {openOrderData_TP?.length === 0 ? (
                            <View style={{ alignItems: 'center', marginTop: hp(7) }}>
                                <Text style={{ color: Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray }}>No TP/SL Order</Text>
                            </View>

                        ) : (
                            <>
                                {openOrderData_TP?.map((item, index) => {
                                    // const takeProfit =
                                    //     item?.take_profit
                                    //         ? item?.order_price
                                    //         : item?.take_profit

                                    // const stopLoss =
                                    //     item?.stop_loss
                                    //         ? item?.order_price
                                    //         : item?.stop_loss

                                    return (
                                        <View key={index}>
                                            <View
                                                style={{
                                                    borderBottomWidth: 1,
                                                    borderBottomColor: Theme == 'Dark' ? ColorPath.borderDark : ColorPath.borderLight,
                                                    marginTop: hp(3),
                                                }}
                                            >
                                                <View
                                                    style={{ flexDirection: "row", justifyContent: "space-between" }}
                                                >
                                                    <View style={styles.header}>
                                                        <Text
                                                            style={[
                                                                styles.symbol,
                                                                {
                                                                    color:
                                                                        Theme == "Dark"
                                                                            ? ColorPath.white
                                                                            : ColorPath.darkblack,
                                                                },
                                                            ]}
                                                        >
                                                            {item?.symbol}
                                                        </Text>
                                                        <View
                                                            style={[
                                                                styles.longTag,
                                                                {
                                                                    backgroundColor:
                                                                        item?.side === "Buy" ? Theme === 'Dark' ? ColorPath.green : ColorPath.light_green : Theme === 'Dark' ? ColorPath.red : ColorPath.light_red,
                                                                },
                                                            ]}
                                                        >
                                                            <Text style={styles.longText}>{item?.side}</Text>
                                                        </View>
                                                    </View>
                                                    <View style={{ alignItems: "flex-end" }}>
                                                        <Text
                                                            style={[
                                                                styles.pnlValue,
                                                                {
                                                                    color:
                                                                        Theme == "Dark"
                                                                            ? ColorPath.lightgray4
                                                                            : ColorPath.gray,
                                                                    marginTop: hp(0.5),
                                                                    fontFamily: FontPath.Poppins_Bold,
                                                                },
                                                            ]}
                                                        >
                                                            {item?.tpsl_mode}
                                                        </Text>
                                                    </View>
                                                </View>

                                                <Text
                                                    style={[
                                                        styles.pnlValue,
                                                        {
                                                            color:
                                                                item?.side === "Buy" ? Theme === 'Dark' ? ColorPath.green : ColorPath.light_green : Theme === 'Dark' ? ColorPath.red : ColorPath.light_red,
                                                            marginTop: hp(0.5), fontWeight: '600'
                                                        },
                                                    ]}
                                                >
                                                    {item?.stop_order_type}
                                                </Text>

                                                <View style={{ flexDirection: 'row', marginTop: hp(1.5), }}>
                                                    <View>
                                                        {item?.stop_loss == null && (
                                                            <View style={{ flexDirection: 'row', alignItems: 'center', width: wp(68) }}>
                                                                <View>
                                                                    <Text style={[styles.label, { color: Theme == "Dark" ? ColorPath.white : ColorPath.gray }]}>
                                                                        Take Profit
                                                                    </Text>

                                                                    <Text style={[
                                                                        styles.value,
                                                                        {
                                                                            color: Theme == "Dark"
                                                                                ? ColorPath.lightgray4
                                                                                : ColorPath.light_green,
                                                                        },
                                                                    ]}>
                                                                        {item?.order_price}
                                                                    </Text>
                                                                </View>
                                                                <View style={{ marginLeft: wp(15) }}>
                                                                    <Text style={[styles.label, { color: Theme == "Dark" ? ColorPath.white : ColorPath.gray }]}>
                                                                        TP Order Price
                                                                    </Text>

                                                                    <Text style={[
                                                                        styles.value,
                                                                        { color: Theme == "Dark" ? ColorPath.lightgray4 : ColorPath.gray }
                                                                    ]}>
                                                                        Market
                                                                    </Text>
                                                                </View>

                                                            </View>
                                                        )}
                                                    </View>

                                                    <View style={{ flexDirection: 'row', alignItems: 'center', }}>
                                                        {item?.take_profit == null && (
                                                            <View style={{ flexDirection: 'row', alignItems: 'center', width: wp(68), marginTop: hp(-3) }}>
                                                                <View>
                                                                    <Text style={[styles.label, { color: Theme == "Dark" ? ColorPath.white : ColorPath.gray }]}>
                                                                        Stop Loss
                                                                    </Text>

                                                                    <Text style={[
                                                                        styles.value,
                                                                        {
                                                                            color: Theme == "Dark"
                                                                                ? ColorPath.lightgray4
                                                                                : ColorPath.light_green,
                                                                        },
                                                                    ]}>
                                                                        {item?.order_price}
                                                                    </Text>
                                                                </View>
                                                                <View style={{ marginLeft: wp(15) }}>
                                                                    <Text style={[styles.label, { color: Theme == "Dark" ? ColorPath.white : ColorPath.gray }]}>
                                                                        SL Order Price
                                                                    </Text>

                                                                    <Text style={[
                                                                        styles.value,
                                                                        { color: Theme == "Dark" ? ColorPath.lightgray4 : ColorPath.gray }
                                                                    ]}>
                                                                        Market
                                                                    </Text>
                                                                </View>
                                                            </View>
                                                        )}
                                                    </View>
                                                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                                                        <Text
                                                            style={[
                                                                styles.label,
                                                                {
                                                                    color:
                                                                        Theme == "Dark"
                                                                            ? ColorPath.white
                                                                            : ColorPath.gray,
                                                                },
                                                            ]}
                                                        >
                                                            Qty
                                                        </Text>
                                                        <Text
                                                            style={[
                                                                styles.value,
                                                                {
                                                                    color:
                                                                        Theme == "Dark"
                                                                            ? ColorPath.lightgray4
                                                                            : ColorPath.gray, marginTop: hp(0.5)
                                                                },
                                                            ]}
                                                        >
                                                            {truncateDecimal(
                                                                parseFloat(item?.size),
                                                                item?.qty_decimal
                                                            ).toFixed(item?.qty_decimal)}
                                                        </Text>
                                                        <TouchableOpacity
                                                            onPress={() => {
                                                                Alert.alert(
                                                                    "Confirm",
                                                                    "Are you sure you want to cancel this order?",
                                                                    [
                                                                        {
                                                                            text: "No",
                                                                            style: "cancel"
                                                                        },
                                                                        {
                                                                            text: "Yes",
                                                                            onPress: () => Cancel_order(item?.order_id, item?.symbol, token)
                                                                        }
                                                                    ]
                                                                );
                                                            }}
                                                            style={[
                                                                styles.cancelbutton,
                                                                {
                                                                    backgroundColor:
                                                                        Theme == 'Dark'
                                                                            ? ColorPath.bluedark
                                                                            : ColorPath.lightgray4, marginTop: hp(1), alignSelf: 'flex-end'
                                                                },
                                                            ]}>
                                                            <Text
                                                                style={[
                                                                    styles.buttontextCancel,
                                                                    {
                                                                        color:
                                                                            Theme == 'Dark'
                                                                                ? ColorPath.white
                                                                                : ColorPath.darkblack,
                                                                    },
                                                                ]}>
                                                                Cancel
                                                            </Text>
                                                        </TouchableOpacity>
                                                    </View>
                                                </View>



                                                <View style={styles.buttonRow}>
                                                </View>
                                            </View>
                                        </View>
                                    )
                                })}
                            </>

                        )}
                    </>
                )}
                {selectData_Open === "Trailing Stop" && (
                    <>
                        {openOrderData_trailing?.length === 0 ? (
                            <View style={{ alignItems: 'center', marginTop: hp(7) }}>
                                <Text style={{ color: Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray }}>No Trailing Stop Orders</Text>
                            </View>

                        ) : (
                            <>
                                {openOrderData_trailing?.map((item, index) => {
                                    const takeProfit =
                                        item?.take_profit && typeof item?.take_profit === "object"
                                            ? item?.take_profit?.trigger_price || "--"
                                            : item?.take_profit || "--";

                                    const stopLoss =
                                        item?.stop_loss && typeof item?.stop_loss === "object"
                                            ? item?.stop_loss?.trigger_price || "--"
                                            : item?.stop_loss || "--";
                                    return (
                                        <View key={index}>

                                            <View
                                                style={{
                                                    borderBottomWidth: 1,
                                                    borderBottomColor: Theme == 'Dark' ? ColorPath.borderDark : ColorPath.borderLight,
                                                    marginTop: hp(3), flexDirection: 'row', paddingBottom: hp(0.6)
                                                }}
                                            >
                                                <View style={{ flex: 1.5 }}>
                                                    <View
                                                        style={{ flexDirection: "row", justifyContent: "space-between" }}
                                                    >
                                                        <View style={styles.header}>
                                                            <Text
                                                                style={[
                                                                    styles.symbol,
                                                                    {
                                                                        color:
                                                                            Theme == "Dark"
                                                                                ? ColorPath.white
                                                                                : ColorPath.darkblack,
                                                                    },
                                                                ]}
                                                            >
                                                                {item?.symbol}
                                                            </Text>
                                                            <View
                                                                style={[
                                                                    styles.longTag,
                                                                    {
                                                                        backgroundColor:
                                                                            item?.side === "Buy" ? Theme === 'Dark' ? ColorPath.green : ColorPath.light_green : Theme === 'Dark' ? ColorPath.red : ColorPath.light_red,
                                                                    },
                                                                ]}
                                                            >
                                                                <Text style={styles.longText}>{item?.side}</Text>
                                                            </View>
                                                        </View>
                                                    </View>
                                                    <Text
                                                        style={[
                                                            styles.pnlValue,
                                                            {
                                                                color:
                                                                    item?.side === "Buy" ? Theme === 'Dark' ? ColorPath.green : ColorPath.light_green : Theme === 'Dark' ? ColorPath.red : ColorPath.light_red,
                                                                marginTop: hp(0.5), fontWeight: '600'
                                                            },
                                                        ]}
                                                    >
                                                        {item?.stop_order_type}
                                                    </Text>

                                                    <View style={{ flexDirection: 'row', marginTop: hp(1.5), }}>
                                                        <View style={{ flex: 1 }}>
                                                            <Text
                                                                style={[
                                                                    styles.label,
                                                                    {
                                                                        color:
                                                                            Theme == "Dark"
                                                                                ? ColorPath.white
                                                                                : ColorPath.gray,
                                                                    },
                                                                ]}
                                                            >
                                                                Trigger Price
                                                            </Text>
                                                            <Text
                                                                style={[
                                                                    styles.value,
                                                                    {
                                                                        color:
                                                                            Theme == "Dark"
                                                                                ? ColorPath.lightgray4
                                                                                : ColorPath.gray, marginTop: hp(0.5)
                                                                    },
                                                                ]}
                                                            >
                                                                {item?.trigger_price}
                                                            </Text>
                                                        </View>

                                                        <View style={{ flex: 1, }}>
                                                            <View >
                                                                <Text
                                                                    style={[
                                                                        styles.label,
                                                                        {
                                                                            color:
                                                                                Theme == "Dark"
                                                                                    ? ColorPath.white
                                                                                    : ColorPath.gray,
                                                                        },
                                                                    ]}
                                                                >
                                                                    Order Price
                                                                </Text>
                                                                <Text
                                                                    style={[
                                                                        styles.value,
                                                                        {
                                                                            color:
                                                                                Theme == "Dark"
                                                                                    ? ColorPath.lightgray4
                                                                                    : ColorPath.gray, marginTop: hp(0.5)
                                                                        },
                                                                    ]}
                                                                >
                                                                    {item?.order_price}
                                                                </Text>
                                                            </View>
                                                        </View>

                                                        <View>
                                                            <Text
                                                                style={[
                                                                    styles.label,
                                                                    {
                                                                        color:
                                                                            Theme == "Dark"
                                                                                ? ColorPath.white
                                                                                : ColorPath.gray,
                                                                    },
                                                                ]}
                                                            >
                                                                Qty
                                                            </Text>
                                                            <Text
                                                                style={[
                                                                    styles.value,
                                                                    {
                                                                        color:
                                                                            Theme == "Dark"
                                                                                ? ColorPath.lightgray4
                                                                                : ColorPath.gray, marginTop: hp(0.5)
                                                                    },
                                                                ]}
                                                            >
                                                                {truncateDecimal(
                                                                    parseFloat(item?.size),
                                                                    item?.qty_decimal
                                                                ).toFixed(item?.qty_decimal)}
                                                            </Text>
                                                        </View>
                                                    </View>
                                                </View>
                                                <View style={{ flex: 1, alignItems: "flex-end" }}>
                                                    {/* <Text
                                                        style={[
                                                            styles.label,
                                                            {
                                                                color:
                                                                    item?.side === "Buy" ? Theme === 'Dark' ? ColorPath.green : ColorPath.light_green : Theme === 'Dark' ? ColorPath.red : ColorPath.light_red, fontWeight: 'bold'
                                                            },
                                                        ]}
                                                    >
                                                        {item?.stop_order_type}
                                                    </Text> */}
                                                    <TouchableOpacity
                                                        onPress={() => {
                                                            Alert.alert(
                                                                "Confirm",
                                                                "Are you sure you want to cancel this order?",
                                                                [
                                                                    {
                                                                        text: "No",
                                                                        style: "cancel"
                                                                    },
                                                                    {
                                                                        text: "Yes",
                                                                        onPress: () => Cancel_order(item?.order_id, item?.symbol, token)
                                                                    }
                                                                ]
                                                            );
                                                        }}
                                                        style={[
                                                            styles.cancelbutton,
                                                            {
                                                                backgroundColor:
                                                                    Theme == 'Dark'
                                                                        ? ColorPath.bluedark
                                                                        : ColorPath.lightgray4, marginTop: hp(7.7), alignSelf: 'flex-end'
                                                            },
                                                        ]}>
                                                        <Text
                                                            style={[
                                                                styles.buttontextCancel,
                                                                {
                                                                    color:
                                                                        Theme == 'Dark'
                                                                            ? ColorPath.white
                                                                            : ColorPath.darkblack,
                                                                },
                                                            ]}>
                                                            Cancel
                                                        </Text>
                                                    </TouchableOpacity>
                                                </View>
                                            </View>
                                        </View>
                                    )
                                })}
                            </>
                        )}

                    </>
                )}
            </View>
        )
    }

    const EntirePosition = () => {
        const estimatedTpUsdt = calculatePnlUsdt(
            position_item?.entry_price,
            take_profit_price,
            position_item?.size,
            position_item?.side,
        );
        const estimatedSlUsdt = calculatePnlUsdt(
            position_item?.entry_price,
            stop_loss_price,
            position_item?.size,
            position_item?.side,
        );

        return (
            <>
                <Text
                    style={{
                        color:
                            Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                        fontSize: 15,
                    }}>
                    Take Profit-By ROI
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: hp(1), }}>
                    <View style={{ position: 'relative' }}>
                        <TextInput
                            placeholder="Take Profit"
                            keyboardType="decimal-pad"
                            placeholderTextColor={
                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                            }
                            style={[
                                styles.inputbox_takeProfit_modiFy,
                                {
                                    backgroundColor:
                                        Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4,
                                    color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                    paddingRight: 40,
                                },
                            ]}
                            maxLength={MaxLengthPrice_take_profit()}
                            onChangeText={(text) => {
                                handlePriceChange_take_profit(text, position_item);
                            }}
                            value={take_profit_price}
                            returnKeyType="done"
                        />

                        <TouchableOpacity
                            onPress={() => {
                                setTake_profit_price('');
                                setRoi_percentage_TP('');
                            }}
                            style={{
                                position: 'absolute',
                                right: wp(0.6),
                                top: '50%',
                                transform: [{ translateY: -22 }],
                                zIndex: 1,
                            }}>
                            <Image source={ImagePath.eraser} style={[styles.erasericon, { tintColor: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]} />
                        </TouchableOpacity>
                    </View>

                    <TextInput
                        placeholder='ROI %'
                        placeholderTextColor={
                            Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                        }
                        style={[
                            styles.inputbox_takeProfit_Roi,
                            {
                                backgroundColor:
                                    Theme == 'Dark'
                                        ? ColorPath.blue
                                        : ColorPath.lightgray4,
                                color:
                                    Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                            },
                        ]}
                        maxLength={MaxLengthPrice_roi_tp()}
                        onChangeText={handlePriceChange_Roi_TP}
                        value={roi_percentage_TP}
                        returnKeyType='done'
                        keyboardType='decimal-pad'
                    />
                </View>
                {String(take_profit_price ?? '').trim() !== '' && (
                    <Text
                        style={{
                            color: ColorPath.green,
                            fontSize: 12,
                            marginTop: hp(1),
                        }}>
                        Est. Profit: {formatUsdtAmount(estimatedTpUsdt)} USDT
                    </Text>
                )}

                <View>
                    <Text
                        style={{
                            color:
                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                            marginTop: hp(1.5),
                            fontSize: 15,
                        }}>
                        Stop Loss-By ROI
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: hp(1) }}>
                        <View style={{ position: 'relative' }}>
                            <TextInput
                                placeholder="Stop Loss"
                                keyboardType="decimal-pad"
                                placeholderTextColor={
                                    Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                                }
                                style={[
                                    styles.inputbox_takeProfit_modiFy,
                                    {
                                        backgroundColor:
                                            Theme == 'Dark'
                                                ? ColorPath.blue
                                                : ColorPath.lightgray4,
                                        color:
                                            Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,

                                    },
                                ]}
                                maxLength={MaxLengthPrice_stop_loss()}
                                onChangeText={(text) => {
                                    handlePriceChange_stop_loss(text, position_item);
                                }}
                                value={stop_loss_price}
                                returnKeyType='done'
                            />

                            <TouchableOpacity
                                onPress={() => {
                                    setStop_loss_price('');
                                    setRoi_percentage_SL('');
                                }}
                                style={{
                                    position: 'absolute',
                                    right: wp(0.6),
                                    top: '50%',
                                    transform: [{ translateY: -22 }],
                                }}>
                                <Image source={ImagePath.eraser} style={[styles.erasericon, { tintColor: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]} />
                            </TouchableOpacity>
                        </View>
                        <TextInput
                            placeholder='ROI %'
                            placeholderTextColor={
                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                            }
                            style={[
                                styles.inputbox_takeProfit_Roi,
                                {
                                    backgroundColor:
                                        Theme == 'Dark'
                                            ? ColorPath.blue
                                            : ColorPath.lightgray4,
                                    color:
                                        Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                },
                            ]}
                            maxLength={MaxLengthPrice_roi_sl()}
                            onChangeText={handlePriceChange_Roi_SL}
                            value={roi_percentage_SL}
                            keyboardType='decimal-pad'
                            returnKeyType='done'
                        />
                    </View>
                    {String(stop_loss_price ?? '').trim() !== '' && (
                        <Text
                            style={{
                                color: ColorPath.red,
                                fontSize: 12,
                                marginTop: hp(1),
                            }}>
                            Est. Loss: {formatUsdtAmount(estimatedSlUsdt)} USDT
                        </Text>
                    )}

                    <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: hp(2) }}>
                        <TouchableOpacity onPress={() => { Add_TP_Confirm() }} style={{ backgroundColor: ColorPath.lightgreen, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                            <Text style={{ color: ColorPath.darkblack }}>Confirm</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => { Keyboard.dismiss(); setModal_TP(false); }} style={{ backgroundColor: Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                            <Text style={{ color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }}>Cancel</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </>
        );
    };

    // --- Split TP / SL Helpers & Render ---
    const handleSplitOrderPriceChange = (index, text, type) => {
        const regex = /^\d*\.?\d*$/;
        if (!regex.test(text)) return;
        const setter = type === 'TP' ? setSplitTpOrders : setSplitSlOrders;
        setter(prev => {
            const list = [...prev];
            const current = { ...list[index], price: text };
            const entry = Number(position_item?.entry_price) || 0;
            const lev = Number(position_item?.leverage) || 1;
            const pVal = Number(position_item?.position_value) || 0;
            const size = Number(position_item?.size) || 0;
            const side = (position_item?.side || '').toUpperCase();

            if (text && entry && lev && pVal && size) {
                const p = Number(text);
                let roiVal = 0;
                if (side === 'BUY') {
                    roiVal = type === 'TP'
                        ? ((p - entry) * size * 100) / (pVal / lev)
                        : ((entry - p) * size * 100) / (pVal / lev);
                } else {
                    roiVal = type === 'TP'
                        ? ((entry - p) * size * 100) / (pVal / lev)
                        : ((p - entry) * size * 100) / (pVal / lev);
                }
                current.roi = Math.abs(roiVal).toFixed(2);
            } else if (!text) {
                current.roi = '';
            }
            list[index] = current;
            return list;
        });
    };

    const handleSplitOrderRoiChange = (index, text, type) => {
        let clean = text.replace(/[^0-9.]/g, '');
        const parts = clean.split('.');
        if (parts.length > 2) clean = parts[0] + '.' + parts.slice(1).join('');
        const regex = /^\d*\.?\d*$/;
        if (!regex.test(clean)) return;

        const setter = type === 'TP' ? setSplitTpOrders : setSplitSlOrders;
        setter(prev => {
            const list = [...prev];
            const current = { ...list[index], roi: clean };
            const entry = Number(position_item?.entry_price) || 0;
            const lev = Number(position_item?.leverage) || 1;
            const pVal = Number(position_item?.position_value) || 0;
            const size = Number(position_item?.size) || 0;
            const side = (position_item?.side || '').toUpperCase();
            const priceDec = position_item?.price_decimal != null ? Number(position_item.price_decimal) : 2;

            if (clean && entry && lev && pVal && size) {
                const targetMargin = pVal / lev;
                const pnlTarget = (targetMargin * Number(clean)) / 100;
                const priceDiff = pnlTarget / size;
                let calculatedPrice = 0;

                if (type === 'TP') {
                    calculatedPrice = side === 'BUY' ? entry + priceDiff : entry - priceDiff;
                } else {
                    calculatedPrice = side === 'BUY' ? entry - priceDiff : entry + priceDiff;
                }
                if (calculatedPrice < 0) calculatedPrice = 0;
                current.price = calculatedPrice.toFixed(priceDec);
            } else if (!clean) {
                current.price = '';
            }
            list[index] = current;
            return list;
        });
    };

    const toggleSplitOrderInputMode = (index, type) => {
        const setter = type === 'TP' ? setSplitTpOrders : setSplitSlOrders;
        setter(prev => {
            const list = [...prev];
            const curr = { ...list[index] };
            const currentMode = curr.inputMode || 'price';
            const nextMode = currentMode === 'price' ? 'roi' : 'price';
            curr.inputMode = nextMode;

            const entry = Number(position_item?.entry_price) || 0;
            const lev = Number(position_item?.leverage) || 1;
            const pVal = Number(position_item?.position_value) || 0;
            const size = Number(position_item?.size) || 0;
            const side = (position_item?.side || '').toUpperCase();
            const priceDec = position_item?.price_decimal != null ? Number(position_item.price_decimal) : 2;

            if (nextMode === 'price') {
                // We switched back to Price mode: ensure price is filled from existing ROI if price is empty
                if (!curr.price && curr.roi && entry && lev && pVal && size) {
                    const targetMargin = pVal / lev;
                    const pnlTarget = (targetMargin * Number(curr.roi)) / 100;
                    const priceDiff = pnlTarget / size;
                    let calculatedPrice = 0;
                    if (type === 'TP') {
                        calculatedPrice = side === 'BUY' ? entry + priceDiff : entry - priceDiff;
                    } else {
                        calculatedPrice = side === 'BUY' ? entry - priceDiff : entry + priceDiff;
                    }
                    if (calculatedPrice < 0) calculatedPrice = 0;
                    curr.price = calculatedPrice.toFixed(priceDec);
                }
            } else {
                // We switched to ROI mode: ensure ROI is filled from existing Price if ROI is empty
                if (!curr.roi && curr.price && entry && lev && pVal && size) {
                    const p = Number(curr.price);
                    let roiVal = 0;
                    if (side === 'BUY') {
                        roiVal = type === 'TP'
                            ? ((p - entry) * size * 100) / (pVal / lev)
                            : ((entry - p) * size * 100) / (pVal / lev);
                    } else {
                        roiVal = type === 'TP'
                            ? ((entry - p) * size * 100) / (pVal / lev)
                            : ((p - entry) * size * 100) / (pVal / lev);
                    }
                    curr.roi = Math.abs(roiVal).toFixed(2);
                }
            }
            list[index] = curr;
            return list;
        });
    };

    const handleSplitOrderQtyChange = (index, text, type) => {
        let clean = text.replace(/[^0-9.]/g, '');
        const parts = clean.split('.');
        if (parts.length > 2) clean = parts[0] + '.' + parts.slice(1).join('');
        const regex = /^\d*\.?\d*$/;
        if (!regex.test(clean)) return;

        const setter = type === 'TP' ? setSplitTpOrders : setSplitSlOrders;
        setter(prev => {
            const list = [...prev];
            const totalSize = Number(position_item?.size) || 0;
            const qtyDec = position_item?.qty_decimal != null ? Number(position_item.qty_decimal) : 3;

            // Calculate other orders allocated quantity
            const otherAllocated = list.reduce((sum, item, idx) => {
                if (idx === index) return sum;
                return sum + (Number(item.exitQty) || 0);
            }, 0);
            const maxAllowedForThis = Math.max(0, totalSize - otherAllocated);

            let finalQty = clean;
            if (clean && Number(clean) > maxAllowedForThis) {
                finalQty = maxAllowedForThis > 0 ? maxAllowedForThis.toFixed(qtyDec) : '0';
            }

            const current = { ...list[index], exitQty: finalQty };
            if (finalQty && totalSize > 0) {
                const percent = (Number(finalQty) / totalSize) * 100;
                current.sizePercent = Math.min(100, percent).toFixed(1);
            } else if (!finalQty) {
                current.sizePercent = '';
            }
            list[index] = current;
            return list;
        });
    };

    const handleSplitOrderSizePercentChange = (index, text, type) => {
        let clean = text.replace(/[^0-9.]/g, '');
        const parts = clean.split('.');
        if (parts.length > 2) clean = parts[0] + '.' + parts.slice(1).join('');
        const regex = /^\d*\.?\d*$/;
        if (!regex.test(clean)) return;

        const setter = type === 'TP' ? setSplitTpOrders : setSplitSlOrders;
        setter(prev => {
            const list = [...prev];
            const totalSize = Number(position_item?.size) || 0;
            const qtyDec = position_item?.qty_decimal != null ? Number(position_item.qty_decimal) : 3;

            // Calculate other orders allocated percentage
            const otherAllocatedPercent = list.reduce((sum, item, idx) => {
                if (idx === index) return sum;
                return sum + (Number(item.sizePercent) || (totalSize > 0 ? ((Number(item.exitQty) || 0) / totalSize) * 100 : 0));
            }, 0);
            const maxAllowedPercent = Math.max(0, 100 - otherAllocatedPercent);

            let finalPercent = clean;
            if (clean && Number(clean) > maxAllowedPercent) {
                finalPercent = maxAllowedPercent.toFixed(1);
            }

            const current = { ...list[index], sizePercent: finalPercent };
            if (finalPercent && totalSize > 0) {
                const calcQty = (totalSize * Number(finalPercent)) / 100;
                current.exitQty = calcQty.toFixed(qtyDec);
            } else if (!finalPercent) {
                current.exitQty = '';
            }
            list[index] = current;
            return list;
        });
    };

    const toggleSplitOrderQtyMode = (index, type) => {
        const setter = type === 'TP' ? setSplitTpOrders : setSplitSlOrders;
        setter(prev => {
            const list = [...prev];
            const curr = { ...list[index] };
            const currentMode = curr.qtyMode || 'qty';
            const nextMode = currentMode === 'qty' ? 'percent' : 'qty';
            curr.qtyMode = nextMode;

            const totalSize = Number(position_item?.size) || 0;
            const qtyDec = position_item?.qty_decimal != null ? Number(position_item.qty_decimal) : 3;

            if (nextMode === 'qty') {
                if (!curr.exitQty && curr.sizePercent && totalSize > 0) {
                    const calcQty = (totalSize * Number(curr.sizePercent)) / 100;
                    curr.exitQty = calcQty.toFixed(qtyDec);
                }
            } else {
                if (!curr.sizePercent && curr.exitQty && totalSize > 0) {
                    const percent = (Number(curr.exitQty) / totalSize) * 100;
                    curr.sizePercent = Math.min(100, percent).toFixed(1);
                }
            }
            list[index] = curr;
            return list;
        });
    };

    const addSplitOrder = (type) => {
        const currentOrders = type === 'TP' ? splitTpOrders : splitSlOrders;
        if (currentOrders.length >= 4) return;
        const totalSize = Number(position_item?.size) || 0;
        const qtyDec = position_item?.qty_decimal != null ? Number(position_item.qty_decimal) : 3;
        const allocatedQty = currentOrders.reduce((sum, o) => sum + (Number(o.exitQty) || 0), 0);
        const remQty = Math.max(0, totalSize - allocatedQty);
        const remQtyStr = remQty > 0 ? remQty.toFixed(qtyDec) : '';
        const remPercentStr = totalSize > 0 && remQty > 0 ? Math.min(100, (remQty / totalSize) * 100).toFixed(1) : '';

        const setter = type === 'TP' ? setSplitTpOrders : setSplitSlOrders;
        setter(prev => [
            ...prev,
            { id: Date.now(), price: '', exitQty: remQtyStr, roi: '', sizePercent: remPercentStr, inputMode: 'price', qtyMode: 'qty' }
        ]);
    };

    const removeSplitOrder = (index, type) => {
        const setter = type === 'TP' ? setSplitTpOrders : setSplitSlOrders;
        setter(prev => prev.filter((_, idx) => idx !== index));
    };

    const renderSplitTPSLModalContent = () => {
        const isDark = Theme === 'Dark';
        const isTP = splitActiveTab === 'TP';
        const activeOrders = isTP ? splitTpOrders : splitSlOrders;
        const totalSize = Number(position_item?.size) || 0;
        const allocatedQty = activeOrders.reduce((sum, o) => sum + (Number(o.exitQty) || 0), 0);
        const remainingQty = Math.max(0, totalSize - allocatedQty);
        const allocatedPercent = totalSize > 0 ? Math.min(100, (allocatedQty / totalSize) * 100) : 0;
        const baseCoin = position_item?.base_coin || (currenciesdata?.base_coin ?? 'BTC');
        const quoteCoin = position_item?.quote_coin || (currenciesdata?.quote_coin ?? 'USDT');
        const sideUpper = (position_item?.side || 'BUY').toUpperCase();
        const isLong = sideUpper === 'BUY';

        // Native app color communication matching Set Trailing Stop exactly:
        const cardBg = isDark ? ColorPath.surface1Dark : ColorPath.surface1Light;
        const cardBorder = isDark ? ColorPath.borderDark : ColorPath.borderLight;
        const inputBoxBg = isDark ? ColorPath.blue : ColorPath.lightgray4;
        const textPrimary = isDark ? ColorPath.white : ColorPath.darkblack;
        const textMuted = isDark ? ColorPath.lightgray4 : ColorPath.gray;

        return (
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: hp(4) }}>
                {/* Header Row */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: hp(2) }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <Text style={{ fontSize: 18, fontWeight: '700', color: textPrimary, fontFamily: FontPath.Poppins_SemiBold }}>
                            Set Split TP / SL
                        </Text>
                        <View style={{ backgroundColor: isDark ? 'rgba(46, 219, 173, 0.12)' : '#E6FBF5', paddingHorizontal: 8, paddingVertical: 2.5, borderRadius: 12, marginLeft: 8, borderWidth: 1, borderColor: ColorPath.lightgreen }}>
                            <Text style={{ fontSize: 10, color: ColorPath.lightgreen, fontWeight: '700' }}>Max 4 Orders</Text>
                        </View>
                    </View>
                    <TouchableOpacity onPress={() => { Keyboard.dismiss(); setModal_TP(false); }} style={{ padding: 4 }}>
                        <Image source={ImagePath.rongicon} style={{ width: wp(4.2), height: hp(2.2), resizeMode: 'contain', tintColor: isDark ? ColorPath.lightgray : ColorPath.gray }} />
                    </TouchableOpacity>
                </View>

                {/* Top Summary Card */}
                <View style={{ backgroundColor: cardBg, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: cardBorder, marginBottom: hp(2) }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: cardBorder }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <Text style={{ fontSize: 15, fontWeight: '700', color: textPrimary, marginRight: 8 }}>
                                {position_item?.symbol || (currenciesdata?.symbol ?? 'BTCUSDT')}
                            </Text>
                            <View style={{ backgroundColor: isLong ? 'rgba(46, 219, 173, 0.15)' : 'rgba(246, 70, 93, 0.15)', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4, marginRight: 6 }}>
                                <Text style={{ fontSize: 11, fontWeight: '800', color: isLong ? ColorPath.lightgreen : ColorPath.red }}>
                                    {isLong ? 'LONG' : 'SHORT'}
                                </Text>
                            </View>
                            <View style={{ backgroundColor: isDark ? ColorPath.borderDark : '#E5E7EB', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4 }}>
                                <Text style={{ fontSize: 11, fontWeight: '600', color: isDark ? ColorPath.lightgray4 : ColorPath.gray2 }}>
                                    {position_item?.leverage || 1}x
                                </Text>
                            </View>
                        </View>
                        <Text style={{ fontSize: 13, fontWeight: '600', color: textMuted }}>
                            Size: <Text style={{ fontWeight: '700', color: textPrimary }}>{totalSize} {baseCoin}</Text>
                        </Text>
                    </View>

                    {/* Stats Grid */}
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 }}>
                        <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 10, color: textMuted, textTransform: 'uppercase', marginBottom: 3, fontWeight: '600' }}>ENTRY PRICE</Text>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: textPrimary }}>
                                ${truncateDecimal(parseFloat(position_item?.entry_price || 0), position_item?.price_decimal).toFixed(position_item?.price_decimal || 2)}
                            </Text>
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 10, color: textMuted, textTransform: 'uppercase', marginBottom: 3, fontWeight: '600' }}>MARKET PRICE</Text>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: textPrimary }}>
                                ${position_item?.mark_price || '--'}
                            </Text>
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 10, color: textMuted, textTransform: 'uppercase', marginBottom: 3, fontWeight: '600' }}>LOCKED MARGIN</Text>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: textPrimary }}>
                                ${truncateDecimal(parseFloat(position_item?.position_balance || position_item?.initial_margin || 0), 2).toFixed(2)}
                            </Text>
                        </View>
                        <View style={{ flex: 1, alignItems: 'flex-end' }}>
                            <Text style={{ fontSize: 10, color: textMuted, textTransform: 'uppercase', marginBottom: 3, fontWeight: '600' }}>LIQ. PRICE</Text>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: textPrimary }}>
                                ${position_item?.liq_price ? truncateDecimal(parseFloat(position_item?.liq_price), position_item?.price_decimal).toFixed(position_item?.price_decimal || 2) : '--'}
                            </Text>
                        </View>
                    </View>
                </View>

                {/* TP / SL Toggle Tabs */}
                <View style={{ flexDirection: 'row', marginBottom: hp(2) }}>
                    <TouchableOpacity
                        onPress={() => setSplitActiveTab('TP')}
                        activeOpacity={0.8}
                        style={{
                            flex: 1,
                            paddingVertical: 11,
                            borderRadius: 10,
                            flexDirection: 'row',
                            justifyContent: 'center',
                            alignItems: 'center',
                            backgroundColor: isTP ? (isDark ? 'rgba(46, 219, 173, 0.15)' : '#D1FAE5') : cardBg,
                            marginRight: 6,
                            borderWidth: 1,
                            borderColor: isTP ? ColorPath.lightgreen : cardBorder
                        }}
                    >
                        <View style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: ColorPath.lightgreen, marginRight: 6 }} />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: isTP ? ColorPath.lightgreen : textMuted }}>
                            Take Profit (TP)
                        </Text>
                        <View style={{ backgroundColor: isTP ? 'rgba(46, 219, 173, 0.25)' : (isDark ? ColorPath.borderDark : '#E5E7EB'), paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: 10, marginLeft: 6 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: isTP ? ColorPath.lightgreen : textMuted }}>
                                {splitTpOrders.length}/4
                            </Text>
                        </View>
                    </TouchableOpacity>

                    <TouchableOpacity
                        onPress={() => setSplitActiveTab('SL')}
                        activeOpacity={0.8}
                        style={{
                            flex: 1,
                            paddingVertical: 11,
                            borderRadius: 10,
                            flexDirection: 'row',
                            justifyContent: 'center',
                            alignItems: 'center',
                            backgroundColor: !isTP ? (isDark ? 'rgba(246, 70, 93, 0.15)' : '#FEE2E2') : cardBg,
                            marginLeft: 6,
                            borderWidth: 1,
                            borderColor: !isTP ? ColorPath.red : cardBorder
                        }}
                    >
                        <View style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: ColorPath.red, marginRight: 6 }} />
                        <Text style={{ fontSize: 13, fontWeight: '700', color: !isTP ? ColorPath.red : textMuted }}>
                            Stop Loss (SL)
                        </Text>
                        <View style={{ backgroundColor: !isTP ? 'rgba(246, 70, 93, 0.25)' : (isDark ? ColorPath.borderDark : '#E5E7EB'), paddingHorizontal: 6, paddingVertical: 1.5, borderRadius: 10, marginLeft: 6 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: !isTP ? ColorPath.red : textMuted }}>
                                {splitSlOrders.length}/4
                            </Text>
                        </View>
                    </TouchableOpacity>
                </View>

                {/* Allocation Progress Bar */}
                <View style={{ marginBottom: hp(2.2) }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 7 }}>
                        <Text style={{ fontSize: 11, color: textMuted }}>
                            Allocated for {isTP ? 'TP' : 'SL'}: <Text style={{ fontWeight: '700', color: textPrimary }}>{allocatedQty.toFixed(3)} {baseCoin} ({allocatedPercent.toFixed(0)}%)</Text>
                        </Text>
                        <Text style={{ fontSize: 11, color: ColorPath.lightgreen, fontWeight: '700' }}>
                            Remaining: {remainingQty.toFixed(3)} {baseCoin}
                        </Text>
                    </View>
                    <View style={{ height: 6, backgroundColor: cardBorder, borderRadius: 3, overflow: 'hidden' }}>
                        <View style={{ height: '100%', width: `${allocatedPercent}%`, backgroundColor: isTP ? ColorPath.lightgreen : ColorPath.red, borderRadius: 3 }} />
                    </View>
                </View>

                {/* Dynamic Orders List */}
                {activeOrders.map((ord, idx) => {
                    const priceNum = Number(ord.price) || 0;
                    const qtyNum = Number(ord.exitQty) || 0;
                    const entryNum = Number(position_item?.entry_price) || 0;
                    let estPnl = null;
                    if (priceNum > 0 && qtyNum > 0 && entryNum > 0) {
                        estPnl = isLong ? (priceNum - entryNum) * qtyNum : (entryNum - priceNum) * qtyNum;
                    }

                    return (
                        <View
                            key={ord.id || idx}
                            style={{
                                backgroundColor: cardBg,
                                borderRadius: 12,
                                padding: 14,
                                borderWidth: 1,
                                borderColor: cardBorder,
                                marginBottom: hp(1.6),
                            }}
                        >
                            {/* Card Header */}
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                                <Text style={{ fontSize: 14, fontWeight: '700', color: textPrimary }}>
                                    {isTP ? 'Take Profit' : 'Stop Loss'} #{idx + 1}
                                </Text>
                                {activeOrders.length > 1 && (
                                    <TouchableOpacity onPress={() => removeSplitOrder(idx, isTP ? 'TP' : 'SL')} style={{ padding: 4 }}>
                                        <Image source={ImagePath.deleteicon} style={{ width: wp(4.5), height: hp(2.2), resizeMode: 'contain', tintColor: ColorPath.red }} />
                                    </TouchableOpacity>
                                )}
                            </View>

                            {/* Inputs: Price/ROI & Exit Quantity/Size% */}
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
                                <View style={{ flex: 1, marginRight: 6 }}>
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                                        <Text style={{ fontSize: 11, color: textMuted, fontWeight: '500' }}>
                                            {(ord.inputMode || 'price') === 'roi' ? (isTP ? 'Profit (ROI %)' : 'Loss (ROI %)') : 'Price'}
                                        </Text>
                                        <TouchableOpacity
                                            onPress={() => toggleSplitOrderInputMode(idx, isTP ? 'TP' : 'SL')}
                                            activeOpacity={0.7}
                                            style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: isDark ? 'rgba(46, 219, 173, 0.12)' : '#E6FBF5', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5, borderWidth: 1, borderColor: isDark ? 'rgba(46, 219, 173, 0.3)' : ColorPath.lightgreen }}
                                        >
                                            <Text style={{ fontSize: 10, color: ColorPath.lightgreen, fontWeight: '700' }}>
                                                {(ord.inputMode || 'price') === 'roi' ? '⇄ Price' : '⇄ ROI %'}
                                            </Text>
                                        </TouchableOpacity>
                                    </View>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: inputBoxBg, borderRadius: 8, borderWidth: 1, borderColor: cardBorder, paddingHorizontal: 12, height: 44 }}>
                                        {(ord.inputMode || 'price') === 'roi' ? (
                                            <TextInput
                                                placeholder={isTP ? 'Target ROI' : 'Loss ROI'}
                                                placeholderTextColor={textMuted}
                                                keyboardType="decimal-pad"
                                                value={ord.roi != null ? String(ord.roi) : ''}
                                                onChangeText={t => handleSplitOrderRoiChange(idx, t, isTP ? 'TP' : 'SL')}
                                                style={{ flex: 1, color: textPrimary, fontSize: 14, fontWeight: '600', padding: 0 }}
                                                returnKeyType="done"
                                            />
                                        ) : (
                                            <TextInput
                                                placeholder="Price"
                                                placeholderTextColor={textMuted}
                                                keyboardType="decimal-pad"
                                                value={ord.price != null ? String(ord.price) : ''}
                                                onChangeText={t => handleSplitOrderPriceChange(idx, t, isTP ? 'TP' : 'SL')}
                                                style={{ flex: 1, color: textPrimary, fontSize: 14, fontWeight: '600', padding: 0 }}
                                                returnKeyType="done"
                                            />
                                        )}
                                        <Text style={{ color: textMuted, fontSize: 12, fontWeight: '600' }}>
                                            {(ord.inputMode || 'price') === 'roi' ? '%' : '$'}
                                        </Text>
                                    </View>
                                </View>

                                <View style={{ flex: 1, marginLeft: 6 }}>
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                                        <Text style={{ fontSize: 11, color: textMuted, fontWeight: '500' }}>
                                            {(ord.qtyMode || 'qty') === 'percent' ? 'Exit Size (%)' : 'Exit Quantity'}
                                        </Text>
                                        <TouchableOpacity
                                            onPress={() => toggleSplitOrderQtyMode(idx, isTP ? 'TP' : 'SL')}
                                            activeOpacity={0.7}
                                            style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: isDark ? 'rgba(46, 219, 173, 0.12)' : '#E6FBF5', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5, borderWidth: 1, borderColor: isDark ? 'rgba(46, 219, 173, 0.3)' : ColorPath.lightgreen }}
                                        >
                                            <Text style={{ fontSize: 10, color: ColorPath.lightgreen, fontWeight: '700' }}>
                                                {(ord.qtyMode || 'qty') === 'percent' ? '⇄ Qty' : '⇄ Size %'}
                                            </Text>
                                        </TouchableOpacity>
                                    </View>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: inputBoxBg, borderRadius: 8, borderWidth: 1, borderColor: cardBorder, paddingHorizontal: 12, height: 44 }}>
                                        {(ord.qtyMode || 'qty') === 'percent' ? (
                                            <TextInput
                                                placeholder="Size %"
                                                placeholderTextColor={textMuted}
                                                keyboardType="decimal-pad"
                                                value={ord.sizePercent != null ? String(ord.sizePercent) : ''}
                                                onChangeText={t => handleSplitOrderSizePercentChange(idx, t, isTP ? 'TP' : 'SL')}
                                                style={{ flex: 1, color: textPrimary, fontSize: 14, fontWeight: '600', padding: 0 }}
                                                returnKeyType="done"
                                            />
                                        ) : (
                                            <TextInput
                                                placeholder="Qty"
                                                placeholderTextColor={textMuted}
                                                keyboardType="decimal-pad"
                                                value={ord.exitQty != null ? String(ord.exitQty) : ''}
                                                onChangeText={t => handleSplitOrderQtyChange(idx, t, isTP ? 'TP' : 'SL')}
                                                style={{ flex: 1, color: textPrimary, fontSize: 14, fontWeight: '600', padding: 0 }}
                                                returnKeyType="done"
                                            />
                                        )}
                                        <Text style={{ color: textMuted, fontSize: 12, fontWeight: '600' }}>
                                            {(ord.qtyMode || 'qty') === 'percent' ? '%' : baseCoin}
                                        </Text>
                                    </View>
                                </View>
                            </View>

                            {/* Sub Calculation Row */}
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 9, borderTopWidth: 1, borderTopColor: cardBorder }}>
                                <View>
                                    <Text style={{ fontSize: 10, color: textMuted }}>Exit Price</Text>
                                    <Text style={{ fontSize: 11, fontWeight: '700', color: textPrimary, marginTop: 1 }}>
                                        {ord.price ? `$${ord.price}` : '—'}
                                    </Text>
                                </View>
                                <View style={{ alignItems: 'center' }}>
                                    <Text style={{ fontSize: 10, color: textMuted }}>Exit Qty</Text>
                                    <Text style={{ fontSize: 11, fontWeight: '700', color: textPrimary, marginTop: 1 }}>
                                        {ord.exitQty ? `${ord.exitQty} ${baseCoin}` : '—'}
                                    </Text>
                                </View>
                                <View style={{ alignItems: 'flex-end' }}>
                                    <Text style={{ fontSize: 10, color: textMuted }}>Est. P&L</Text>
                                    <Text style={{ fontSize: 11, fontWeight: '800', color: estPnl == null ? textMuted : estPnl >= 0 ? ColorPath.lightgreen : ColorPath.red, marginTop: 1 }}>
                                        {estPnl == null ? '—' : `${estPnl >= 0 ? '+' : ''}${estPnl.toFixed(2)} ${quoteCoin}`}
                                    </Text>
                                </View>
                            </View>
                        </View>
                    );
                })}

                {/* Add Order Button */}
                {activeOrders.length < 4 && (
                    <TouchableOpacity
                        onPress={() => addSplitOrder(isTP ? 'TP' : 'SL')}
                        activeOpacity={0.8}
                        style={{
                            borderWidth: 1,
                            borderColor: cardBorder,
                            borderStyle: 'dashed',
                            borderRadius: 10,
                            paddingVertical: 13,
                            alignItems: 'center',
                            justifyContent: 'center',
                            marginBottom: hp(1.8),
                            backgroundColor: isDark ? 'rgba(46, 219, 173, 0.04)' : '#F5FBF9'
                        }}
                    >
                        <Text style={{ fontSize: 13, fontWeight: '700', color: ColorPath.lightgreen }}>
                            + Add Split {isTP ? 'Take Profit' : 'Stop Loss'} Order ({activeOrders.length}/4)
                        </Text>
                    </TouchableOpacity>
                )}

                {/* Execution Notes */}
                <View style={{ backgroundColor: cardBg, borderRadius: 10, padding: 12, borderWidth: 1, borderColor: cardBorder, marginBottom: hp(2) }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 5 }}>
                        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: ColorPath.lightgreen, marginRight: 6 }} />
                        <Text style={{ fontSize: 11, fontWeight: '700', color: ColorPath.lightgreen }}>Execution Notes</Text>
                    </View>
                    <Text style={{ fontSize: 10, color: textMuted, lineHeight: 15 }}>
                        • When market price reaches your trigger price, orders are submitted as market close orders.
                    </Text>
                    <Text style={{ fontSize: 10, color: textMuted, lineHeight: 15 }}>
                        • Max 4 split TP and 4 split SL orders can be set independently up to 100% position size.
                    </Text>
                </View>

                {/* Footer Status and Actions */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12, borderTopWidth: 1, borderTopColor: cardBorder }}>
                    <Text style={{ fontSize: 11, color: textMuted }}>
                        TP: <Text style={{ color: ColorPath.lightgreen, fontWeight: '700' }}>{splitTpOrders.filter(o => o.price && o.exitQty).length} ord</Text> ({splitTpOrders.reduce((sum, o) => sum + (Number(o.exitQty) || 0), 0).toFixed(2)})  •  SL: <Text style={{ color: ColorPath.red, fontWeight: '700' }}>{splitSlOrders.filter(o => o.price && o.exitQty).length} ord</Text> ({splitSlOrders.reduce((sum, o) => sum + (Number(o.exitQty) || 0), 0).toFixed(2)})
                    </Text>
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: hp(2) }}>
                    <TouchableOpacity
                        onPress={() => {
                            const firstTp = splitTpOrders.find(o => o.price) || splitTpOrders[0];
                            const firstSl = splitSlOrders.find(o => o.price) || splitSlOrders[0];
                            if (firstTp?.price) setTake_profit_price(firstTp.price);
                            if (firstSl?.price) setStop_loss_price(firstSl.price);
                            Add_TP_Confirm(splitTpOrders, splitSlOrders);
                        }}
                        style={{ flex: 1, backgroundColor: ColorPath.lightgreen, paddingVertical: 13, borderRadius: 8, marginRight: 8, alignItems: 'center' }}
                    >
                        <Text style={{ color: ColorPath.darkblack, fontWeight: '700', fontSize: 15 }}>Confirm</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        onPress={() => { Keyboard.dismiss(); setModal_TP(false); }}
                        style={{ flex: 1, backgroundColor: isDark ? ColorPath.blue : ColorPath.lightgray4, paddingVertical: 13, borderRadius: 8, marginLeft: 8, alignItems: 'center', borderWidth: 1, borderColor: cardBorder }}
                    >
                        <Text style={{ color: textPrimary, fontWeight: '600', fontSize: 15 }}>Cancel</Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>
        );
    };

    /*
    const PartialPosition = () => {
        return (
            <ScrollView keyboardShouldPersistTaps="handled">
                <Text
                    style={{
                        color:
                            Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                        fontSize: 15,
                    }}>
                    Quantity
                </Text>
                <View style={{ marginTop: hp(1), }}>
                    <View>
                        <TextInput
                            placeholder="Order Quantity"
                            keyboardType="decimal-pad"
                            placeholderTextColor={
                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                            }
                            style={[
                                styles.inputbox_takeProfit_Quantity,
                                {
                                    backgroundColor:
                                        Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4,
                                    color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                    paddingRight: 40,
                                },
                            ]}
                            maxLength={PartialPosition_quantity()}
                            onChangeText={handleAmountPartialPosition}
                            value={partial_pos_qty}
                            returnKeyType="done"
                        />
                    </View>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: hp(2) }}>
                    <Text
                        style={{
                            color:
                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                            fontSize: 15,
                        }}>
                        Take Profit_By ROI
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <TouchableOpacity onPress={() => CheckLimitTP()} activeOpacity={0.8}>
                            <Image
                                source={isChecked ? ImagePath.checkfill : ImagePath.checkoutline}
                                style={{ width: wp(4), height: hp(2), resizeMode: 'contain' }}
                            />
                        </TouchableOpacity>
                        <Text
                            style={{
                                color:
                                    Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                fontSize: 15, marginLeft: wp(2)
                            }}>
                            Limit
                        </Text>

                    </View>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: hp(1), }}>
                    <View style={{ position: 'relative' }}>
                        <TextInput
                            placeholder="Take Profit"
                            keyboardType="decimal-pad"
                            placeholderTextColor={
                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                            }
                            style={[
                                styles.inputbox_takeProfit_modiFy,
                                {
                                    backgroundColor:
                                        Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4,
                                    color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                    paddingRight: 40,
                                },
                            ]}
                            maxLength={MaxLengthPrice_TP_PartialPosition()}
                            onChangeText={handlePriceChange_TP_PartisalPosition}
                            value={partial_pos_TP}
                            returnKeyType="done"
                        />

                        <TouchableOpacity
                            onPress={() => {
                                setPartial_pos_TP('');
                                setPartial_pos_TP_Roi('');
                            }}
                            style={{
                                position: 'absolute',
                                right: wp(0.6),
                                top: '50%',
                                transform: [{ translateY: -22 }],
                                zIndex: 1,
                            }}>
                            <Image source={ImagePath.eraser} style={[styles.erasericon, { tintColor: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]} />
                        </TouchableOpacity>
                    </View>


                    <TextInput
                        placeholder='ROI %'
                        placeholderTextColor={
                            Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                        }
                        style={[
                            styles.inputbox_takeProfit_Roi,
                            {
                                backgroundColor:
                                    Theme == 'Dark'
                                        ? ColorPath.blue
                                        : ColorPath.lightgray4,
                                color:
                                    Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                            },
                        ]}
                        maxLength={MaxLengthPrice_roi_tp_par()}
                        onChangeText={handlePriceChange_Roi_TP_par}
                        value={partial_pos_TP_Roi}
                        returnKeyType='done'
                    />
                </View>

                {isChecked && (
                    <View style={{ marginTop: hp(2), }} >
                        <TextInput
                            placeholder="Price "
                            keyboardType="decimal-pad"
                            placeholderTextColor={
                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                            }
                            style={[
                                styles.inputbox_takeProfit_Quantity,
                                {
                                    backgroundColor:
                                        Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4,
                                    color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                    paddingRight: 40,
                                },
                            ]}
                            maxLength={MaxLengthPrice_Partial_Position()}
                            onChangeText={handlePriceChange_Partial_Position}
                            value={partial_pos_TP_Limit}
                            returnKeyType="done"
                        />
                    </View>
                )}
                <View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: hp(2) }}>
                        <Text
                            style={{
                                color:
                                    Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                fontSize: 15,
                            }}>
                            Stop Loss_By ROI
                        </Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <TouchableOpacity onPress={() => CheckLimitSL()} activeOpacity={0.8}>
                                <Image
                                    source={isChecked_SL ? ImagePath.checkfill : ImagePath.checkoutline}
                                    style={{ width: wp(4), height: hp(2), resizeMode: 'contain' }}
                                />
                            </TouchableOpacity>
                            <Text
                                style={{
                                    color:
                                        Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                    fontSize: 15, marginLeft: wp(2)
                                }}>
                                Limit
                            </Text>

                        </View>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: hp(1) }}>
                        <View style={{ position: 'relative' }}>
                            <TextInput
                                placeholder="Stop Loss"
                                keyboardType="decimal-pad"
                                placeholderTextColor={
                                    Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                                }
                                style={[
                                    styles.inputbox_takeProfit_modiFy,
                                    {
                                        backgroundColor:
                                            Theme == 'Dark'
                                                ? ColorPath.blue
                                                : ColorPath.lightgray4,
                                        color:
                                            Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,

                                    },
                                ]}
                                maxLength={MaxLengthPrice_SL_PartisalPosition()}
                                onChangeText={handlePriceChange_SL_PartisalPosition}
                                value={partial_pos_SL}
                                returnKeyType='done'
                            />

                            <TouchableOpacity
                                onPress={() => {
                                    setPartial_pos_SL('');
                                    setPartial_pos_SL_Roi('');
                                }}
                                style={{
                                    position: 'absolute',
                                    right: wp(0.6),
                                    top: '50%',
                                    transform: [{ translateY: -22 }],
                                    zIndex: 1,
                                }}>
                                <Image source={ImagePath.eraser} style={[styles.erasericon, { tintColor: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]} />
                            </TouchableOpacity>
                        </View>
                        <TextInput
                            placeholder='ROI %'
                            placeholderTextColor={
                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                            }
                            style={[
                                styles.inputbox_takeProfit_Roi,
                                {
                                    backgroundColor:
                                        Theme == 'Dark'
                                            ? ColorPath.blue
                                            : ColorPath.lightgray4,
                                    color:
                                        Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                },
                            ]}
                            maxLength={MaxLengthPrice_roi_sl_par()}
                            onChangeText={handlePriceChange_Roi_SL_par}
                            value={partial_pos_SL_Roi}
                            returnKeyType='done'
                        />
                    </View>
                    {isChecked_SL && (
                        <View style={{ marginTop: hp(2), }} >
                            <TextInput
                                placeholder="Price "
                                keyboardType="decimal-pad"
                                placeholderTextColor={
                                    Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                                }
                                style={[
                                    styles.inputbox_takeProfit_Quantity,
                                    {
                                        backgroundColor:
                                            Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4,
                                        color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                        paddingRight: 40,
                                    },
                                ]}
                                maxLength={MaxLengthPrice_Sl_Limit_PartisalPosition()}
                                onChangeText={handlePriceChange_SL_Limit_PartisalPosition}
                                value={partial_pos_SL_Limit}
                                returnKeyType="done"
                            />
                        </View>
                    )}
                    <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: hp(2) }}>
                        <TouchableOpacity onPress={() => { Add_TP_Confirm() }} style={{ backgroundColor: ColorPath.lightgreen, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                            <Text style={{ color: ColorPath.darkblack }}>Confirm</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => { Keyboard.dismiss(); setModal_TP(false); }} style={{ backgroundColor: Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                            <Text style={{ color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }}>Cancel</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </ScrollView>
        );
    };
    */

    const PartialPosition_open = () => {
        return (
            <>
                {/* <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', }}>
                    <Text
                        style={{
                            color:
                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                            fontSize: 15,
                        }}>
                        Increase Margin (USDT)
                    </Text>

                    <Text
                        style={{
                            color:
                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                            fontSize: 15,
                        }}>
                        BY Distance (USDT)
                    </Text>
                </View>
                <View style={{ marginTop: hp(1), }}>
                    <TextInput
                        placeholder="Enter at least 1 USDT"
                        keyboardType="decimal-pad"
                        placeholderTextColor={
                            Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                        }
                        style={[
                            styles.inputbox_takeProfit_Quantity,
                            {
                                backgroundColor:
                                    Theme == 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4,
                                color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                paddingRight: 40,
                            },
                        ]}

                        returnKeyType='done'
                    />
                </View>
                <View style={{ marginTop: hp(1), }}>
                    <TextInput
                        placeholder="Enter at least 1 USDT"
                        keyboardType="decimal-pad"
                        placeholderTextColor={
                            Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                        }
                        style={[
                            styles.inputbox_takeProfit_Quantity,
                            {
                                backgroundColor:
                                    Theme == 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4,
                                color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                paddingRight: 40,
                            },
                        ]}

                        returnKeyType='done'
                    />
                </View> */}
            </>
        );
    };


    const IncreaseMargin = () => {
        const MaX_Increase = (parseFloat(position_item?.position_value) - parseFloat(position_item?.position_balance)).toFixed(4);
        return (
            <>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', }}>
                    <Text
                        style={{
                            color:
                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                            fontSize: 15,
                        }}>
                        Increase Margin (USDT)
                    </Text>

                    <Text
                        style={{
                            color:
                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                            fontSize: 15,
                        }}>
                        BY Distance (USDT)
                    </Text>
                </View>
                <View style={{ marginTop: hp(1), }}>
                    <TextInput
                        placeholder="Enter at least 1 USDT"
                        keyboardType="decimal-pad"
                        placeholderTextColor={
                            Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                        }
                        style={[
                            styles.inputbox_takeProfit_Quantity,
                            {
                                backgroundColor:
                                    Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4,
                                color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                paddingRight: 40,
                            },
                        ]}
                        maxLength={MaxLengthPrice_Increase_margin()}
                        onChangeText={handlePriceChange_Increase_margin}
                        value={increase_margin_value}
                        returnKeyType="done"
                    />
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: hp(2) }}>
                    <Text style={{ color: Theme === 'Dark' ? ColorPath.lightgray : ColorPath.gray, fontSize: 13, }}>Initial Margin</Text>
                    <Text style={{ color: Theme === 'Dark' ? ColorPath.lightgray : ColorPath.gray2, fontSize: 13, }}>{Number(position_item?.initial_margin).toFixed(4)} USDT</Text>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: hp(1), }}>
                    <Text style={{ color: Theme === 'Dark' ? ColorPath.lightgray : ColorPath.gray, fontSize: 13, }}>Max. Increase</Text>
                    <Text style={{ color: Theme === 'Dark' ? ColorPath.lightgray : ColorPath.gray2, fontSize: 13, }}>{MaX_Increase} USDT</Text>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: hp(1) }}>
                    <Text style={{ color: Theme === 'Dark' ? ColorPath.lightgray : ColorPath.gray, fontSize: 13, }}>Liq. Price</Text>
                    <Text style={{ color: Theme === 'Dark' ? ColorPath.lightgray : ColorPath.gray2, fontSize: 13, }}>{position_item?.liq_price === '' ? '--' : position_item?.liq_price} USDT</Text>
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: hp(2) }}>
                    <TouchableOpacity onPress={() => { Add_AM_Confirm() }} style={{ backgroundColor: ColorPath.lightgreen, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                        <Text style={{ color: ColorPath.darkblack }}>Confirm</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => setModal_AM(false)} style={{ backgroundColor: Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                        <Text style={{ color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }}>Cancel</Text>
                    </TouchableOpacity>
                </View>
            </>
        )
    }

    const DecreaseMargin = () => {
        const Max_Decrease = (parseFloat(position_item?.position_balance) - parseFloat(position_item?.initial_margin)).toFixed(4);
        return (
            <>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', }}>
                    <Text
                        style={{
                            color:
                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                            fontSize: 15,
                        }}>
                        Decrease Margin (USDT)
                    </Text>

                    <Text
                        style={{
                            color:
                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                            fontSize: 15,
                        }}>
                        BY Distance (USDT)
                    </Text>
                </View>
                <View style={{ marginTop: hp(1), }}>
                    <TextInput
                        placeholder="Enter at least 1 USDT"
                        keyboardType="decimal-pad"
                        placeholderTextColor={
                            Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                        }
                        style={[
                            styles.inputbox_takeProfit_Quantity,
                            {
                                backgroundColor:
                                    Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4,
                                color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                paddingRight: 40,
                            },
                        ]}
                        maxLength={MaxLengthPrice_Decrease_margin()}
                        onChangeText={handlePriceChange_Decrease_margin}
                        value={decrease_margin_value}
                        returnKeyType="done"
                    />
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: hp(2) }}>
                    <Text style={{ color: Theme === 'Dark' ? ColorPath.lightgray : ColorPath.gray, fontSize: 13, }}>Initial Margin</Text>
                    <Text style={{ color: Theme === 'Dark' ? ColorPath.lightgray : ColorPath.gray2, fontSize: 13, }}>{(Number(position_item?.initial_margin).toFixed(4))} USDT</Text>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: hp(1), }}>
                    <Text style={{ color: Theme === 'Dark' ? ColorPath.lightgray : ColorPath.gray, fontSize: 13, }}>Max. Decrease</Text>
                    <Text style={{ color: Theme === 'Dark' ? ColorPath.lightgray : ColorPath.gray2, fontSize: 13, }}>{Max_Decrease <= 0 ? 0 : Max_Decrease} USDT</Text>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: hp(1) }}>
                    <Text style={{ color: Theme === 'Dark' ? ColorPath.lightgray : ColorPath.gray, fontSize: 13, }}>Liq. Price</Text>
                    <Text style={{ color: Theme === 'Dark' ? ColorPath.lightgray : ColorPath.gray2, fontSize: 13, }}>{position_item?.liq_price === '' ? '--' : position_item?.liq_price} USDT</Text>
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: hp(2) }}>
                    <TouchableOpacity onPress={() => { Add_AM_Confirm() }} style={{ backgroundColor: ColorPath.lightgreen, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                        <Text style={{ color: ColorPath.darkblack }}>Confirm</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => setModal_AM(false)} style={{ backgroundColor: Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                        <Text style={{ color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }}>Cancel</Text>
                    </TouchableOpacity>
                </View>
            </>
        )
    }

    const Limit_Close = () => {
        return (
            <>
                <View >
                    <Text
                        style={{
                            color:
                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                            fontSize: 15,
                        }}>
                        Closed Price (USDT)
                    </Text>

                </View>
                <View style={{ marginTop: hp(1), }}>
                    <TextInput
                        placeholder="Please enter"
                        keyboardType="decimal-pad"
                        placeholderTextColor={
                            Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                        }
                        style={[
                            styles.inputbox_takeProfit_Quantity,
                            {
                                backgroundColor:
                                    Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4,
                                color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                paddingRight: 40,
                            },
                        ]}
                        maxLength={MaxLengthPrice_Limit_close()}
                        onChangeText={handlePriceChange_Limit_close}
                        value={limit_price_close != null ? String(limit_price_close) : ''}
                        returnKeyType="done"
                    />
                </View>
                <Text
                    style={{
                        color:
                            Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                        fontSize: 15, marginTop: hp(2)
                    }}>
                    Closed Qty
                </Text>
                <View style={{ marginTop: hp(1), }}>
                    <TextInput
                        placeholder="Please enter"
                        keyboardType="decimal-pad"
                        placeholderTextColor={
                            Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                        }
                        style={[
                            styles.inputbox_takeProfit_Quantity,
                            {
                                backgroundColor:
                                    Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4,
                                color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                paddingRight: 40,
                            },
                        ]}
                        maxLength={MaxLengthPrice_limit_qty_close()}
                        onChangeText={handlePriceChange_limit_qty_close}
                        value={limit_qty_close != null ? String(limit_qty_close) : ''}
                        returnKeyType="done"
                    />
                </View>
                <CustomSlider
                    style={{ width: '100%', height: 40 }}
                    minimumValue={0}
                    maximumValue={isFinite(maxValue_pos) && !isNaN(maxValue_pos) ? maxValue_pos : 0}
                    value={parseFloat(limit_qty_close) || 0}
                    Theme={Theme}
                    activeColor={ColorPath.lightgreen}
                    onValueChange={(value) => {
                        handlePriceChange_limit_qty_close(value.toString());
                    }}
                    onSlidingComplete={(value) => {
                        handlePriceChange_limit_qty_close(value.toString());
                    }}
                />
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: hp(2) }}>
                    <TouchableOpacity onPress={() => Post_Only()}>
                        <Image
                            source={post_only_limit ? ImagePath.checkfill : ImagePath.checkoutline}
                            style={{ width: wp(4), height: hp(2), resizeMode: 'contain' }}
                        />
                    </TouchableOpacity>
                    <Text
                        style={{
                            color:
                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                            fontSize: 15, marginLeft: wp(2)
                        }}>
                        Post-Only
                    </Text>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: hp(2) }}>
                    <TouchableOpacity onPress={() => { Keyboard.dismiss(); Add_Close_Confirm(); }} style={{ backgroundColor: ColorPath.lightgreen, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                        <Text style={{ color: ColorPath.darkblack }}>Confirm</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => { Keyboard.dismiss(); setModal_close_by(false); }} style={{ backgroundColor: Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                        <Text style={{ color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }}>Cancel</Text>
                    </TouchableOpacity>
                </View>
            </>
        )
    }

    const Market_Close = () => {
        return (
            <>
                <View >
                    <Text
                        style={{
                            color:
                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                            fontSize: 15,
                        }}>
                        Closed Qty
                    </Text>
                </View>
                <View style={{ marginTop: hp(1), }}>
                    <TextInput
                        placeholder="Please enter"
                        keyboardType="decimal-pad"
                        placeholderTextColor={
                            Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                        }
                        style={[
                            styles.inputbox_takeProfit_Quantity,
                            {
                                backgroundColor:
                                    Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4,
                                color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                paddingRight: 40,
                            },
                        ]}

                        maxLength={MaxLengthPrice_market_close()}
                        onChangeText={handlePriceChange_market_close}
                        value={close_qty_market != null ? String(close_qty_market) : ''}
                        returnKeyType="done"
                    />
                </View>
                <CustomSlider
                    style={{ width: '100%', height: 40 }}
                    minimumValue={0}
                    maximumValue={isFinite(maxValue_pos) && !isNaN(maxValue_pos) ? maxValue_pos : 0}
                    value={parseFloat(close_qty_market) || 0}
                    Theme={Theme}
                    activeColor={ColorPath.lightgreen}
                    onValueChange={(value) => {
                        handlePriceChange_market_close(value.toString());
                    }}
                    onSlidingComplete={(value) => {
                        handlePriceChange_market_close(value.toString());
                    }}
                />
                <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: hp(2) }}>
                    <TouchableOpacity onPress={() => { Keyboard.dismiss(); Add_Limit_Confirm(); }} style={{ backgroundColor: ColorPath.lightgreen, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                        <Text style={{ color: ColorPath.darkblack }}>Confirm</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => { Keyboard.dismiss(); setModal_close_by(false); }} style={{ backgroundColor: Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                        <Text style={{ color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }}>Cancel</Text>
                    </TouchableOpacity>
                </View>
            </>
        )
    }

    const handlePress = bidsValue => {
        setPriceBuy(bidsValue);
        setLimitPriceBuy(bidsValue);
        setLimitPriceSell(bidsValue);
    };

    const handlePressprice = () => {
        setPriceBuy(parseFloat(lastPrice).toString());
        setLimitPriceBuy(parseFloat(lastPrice).toString());
        setLimitPriceSell(parseFloat(lastPrice).toString());
    };

    const onclickOpenOrder = (token) => {
        setOrderSelect(2);
        if (selectData_Open === 'Limit Order') {
            Get_Open_Orders(token);
        }
        if (selectData_Open === 'TP/SL') {
            Get_Open_Orders_TP(token);
        }
        if (selectData_Open === 'Trailing Stop') {
            Get_Open_Orders_Trailing(token);
        }
    };

    const onclickEntire = () => {
        setEntire_position(2);
    };

    const onclickIncrease = () => {
        setIncrease_margin(2);
    };

    const onclick_limit_close = () => {
        setLimit_close(1);
    };

    const ConfirmLeverage = () => {
        Set_Leverage(Leverage_value_Long, Leverage_value_Short, leverage);
        setCurrentLeverageLong(Leverage_value_Long);
        setCurrentLeverageShort(Leverage_value_Short);
        setLeverage(leverage);
        setModalVisible_2x(false);
        Get_Positions(token)
        recalculateCostsAndValues(amountbuy, selectData === 'Market' ? lastPrice : pricebuy);
        setShowResult(false);
        setShowResultSell(false);
    };
    const Add_TP_Confirm = (tpOrders, slOrders) => {
        Keyboard.dismiss();
        if (modal_TP) {
            Get_Trading_Stops(tpOrders, slOrders);
            setModal_TP(false);
            setModal_visible_position_details(false)
        }
        if (modal_TS) {
            Get_Trading_Stops();
            setModal_TS(false);
            setModal_visible_position_details(false)
        }
    }

    const Add_TP_Confirm_deposit = () => {
        if (modal_deposit) {
            if (deposit_amount === '') {
                setToast('Please Enter Amount');
                return;
            }
            if (Number(deposit_amount) > Number(usdtBal)) {
                setToast('Insufficient balance');
                return;
            }
            Deposit_Api();
        }
    };

    const Add_TP_Confirm_withdraw = () => {
        if (modal_withdraw) {
            if (withdraw_amount === '') {
                setToast('Please Enter Amount');
                return;
            }
            else if (Number(withdraw_amount) > Number(balance)) {
                setToast('Insufficient balance');
                return;
            }
            Withdraw_Api();
        }
    };

    const Add_TP_Confirm_open = () => {
        if (modal_TP_Open) {
            // Get_Trading_Stops(user_Id);
            ModiFy_order(openOrder_item?.order_id, openOrder_item?.symbol)
        }
    }
    // const Add_TP_Confirm_modify = () => {
    //     setModal_modify_TP_Open(false);
    // }
    const normalize = (val) => Number(parseFloat(val || 0).toFixed(8));

    const handleModify = () => {
        if (modal_modify) {
            if (price_open_order_modify === '' || isNaN(price_open_order_modify)) {
                setToast('Please enter price');
                return;
            }
            if (Number(price_open_order_modify) <= 0) {
                setToast('Price should be greater than 0');
                return;
            }
            if (amount_open_order_modify === '' || isNaN(amount_open_order_modify)) {
                setToast('Please enter quantity');
                return;
            }
            if (Number(amount_open_order_modify) <= 0) {
                setToast('Quantity should be greater than 0');
                return;
            }
            const isSame =
                normalize(price_open_order_modify) === normalize(openOrder_item?.order_price) &&
                normalize(amount_open_order_modify) === normalize(openOrder_item?.size);

            if (isSame) {
                setModal_modify(false)
                return;
            }
            ModiFy_order(openOrder_item?.order_id, openOrder_item?.symbol);
        }
    };
    const Add_AM_Confirm = () => {
        if (modal_AM) {
            setModal_AM(false);
            Add_Isolated_Margin(position_item)
            setModal_visible_position_details(false);
        }
    }
    const Add_Limit_Confirm = () => {
        if (modal_close_by) {
            if (close_qty_market === '' || isNaN(close_qty_market)) {
                setToast('Please enter quantity');
                return;
            }
            if (Number(close_qty_market) <= 0) {
                setToast('Quantity should be greater than 0');
                return;
            }
            setModal_close_by(false);
            setModal_visible_position_details(false);
            close_position(position_item)
        }
    }

    const Add_Close_Confirm = () => {
        if (modal_close_by) {
            if (limit_price_close === '' || isNaN(limit_price_close)) {
                setToast('Please enter limit price');
                return;
            }
            if (Number(limit_price_close) <= 0) {
                setToast('Price should be greater than 0');
                return;
            }

            if (limit_qty_close === '' || isNaN(limit_qty_close)) {
                setToast('Please enter quantity');
                return;
            }
            if (Number(limit_qty_close) <= 0) {
                setToast('Quantity should be greater than 0');
                return;
            }

            setModal_close_by(false);
            setModal_visible_position_details(false);
            close_position(position_item);
        }
    };

    const ActivationPrice = () => {
        setLimit_TS(!limit_TS)
        if (limit_TS === false) {
            setTrailing_stop_price('')
        }
    }

    const Post_Only = () => {
        setPost_only_limit(!post_only_limit)
    }

    const CheckLimitTP = () => {
        setIsChecked(!isChecked)
        if (isChecked === false) {
            setPartial_pos_TP_Limit('')
        }
    }

    const CheckLimitSL = () => {
        setIsChecked_SL(!isChecked_SL)
        if (isChecked_SL === false) {
            setPartial_pos_SL_Limit('')
        }
    }

    // const value = lastPrice?.toString() || '';
    // const priceDecimal = currenciesdata?.price_decimal || price_decimal_btc;
    // const [intPartRaw, decimalRaw = ''] = value.split('.');
    // const intPartFormatted = Number(intPartRaw).toLocaleString('USDT');
    // const decimalPart = '.' + decimalRaw.padEnd(priceDecimal, '0').substring(0, priceDecimal);
    // const displayPrice = isNaN(Number(lastPrice)) ? '0.00' : intPartFormatted + decimalPart;

    const numToPlainString = (num, decimals = 20) => {
        const n = Number(num);
        if (!isFinite(n)) return '0';
        return n.toLocaleString('fullwide', {
            useGrouping: false,
            maximumFractionDigits: decimals,
        });
    };

    const value = numToPlainString(lastPrice, currenciesdata?.price_decimal || 2);
    const priceDecimal = currenciesdata?.price_decimal || 2;

    const [intPartRaw, decimalRaw = ''] = value.split('.');
    const intPartFormatted = Number(intPartRaw).toLocaleString('en-US');
    const decimalPart = '.' + decimalRaw.padEnd(priceDecimal, '0').substring(0, priceDecimal);

    const displayPrice = isNaN(Number(lastPrice))
        ? '0.00'
        : intPartFormatted + decimalPart;

    const values = numToPlainString(mark_price, currenciesdata?.mark_price || 2);
    const priceDecimals = currenciesdata?.price_decimal || 2;

    const [intPartRaws, decimalRaws = ''] = values.split('.');
    const intPartFormatteds = Number(intPartRaws).toLocaleString('en-US');
    const decimalParts = '.' + decimalRaws.padEnd(priceDecimals, '0').substring(0, priceDecimals);

    const markPrice = isNaN(Number(mark_price))
        ? '0.00'
        : intPartFormatteds + decimalParts;

    const insets = useSafeAreaInsets();

    const minQtyValue = WebSocketUrl === ''
        ? Number(mini_OrderQty) * Number(lastPrice)
        : Number(currenciesdata?.minOrderQty) * Number(lastPrice);
    const position_value_animation = useRef(
        new RNAnimated.Value(0)
    ).current;

    useEffect(() => {
        RNAnimated.timing(position_value_animation, {
            toValue: inlineChartMode ? 0 : 1,
            duration: 170,
            useNativeDriver: true,
        }).start();
    }, [inlineChartMode]);
    const translateX = position_value_animation.interpolate({
        inputRange: [0, 1],
        outputRange: [2, wp(11.2)],
    });

    const handleInlineToggle = (enabled) => {
        if (inlineChartMode !== enabled) {
            setInlineChartMode(enabled);
        }
    };

    useEffect(() => {
        if (!isFocused || inlineChartPreload) {
            return;
        }
        const timer = setTimeout(() => {
            setInlineChartPreload(true);
        }, 120);
        return () => clearTimeout(timer);
    }, [isFocused, inlineChartPreload, symbol, currenciesdata?.symbol]);


    return (
        <SafeAreaView
            style={[
                styles.container,
                { backgroundColor: Theme == 'Dark' ? ColorPath.blue : ColorPath.white, },
            ]}>
            <View style={{
                paddingHorizontal: wp(4),
            }}>
                {modal_deposit === false && modal_withdraw === false &&
                    modal_modify === false && modal_TP === false &&
                    modal_close_by === false &&
                    modal_AM === false &&
                    modal_TP_Open === false && modal_TS === false ? (
                    <>
                        {deposit_amount !== '' || withdraw_amount !== '' ? (
                            <>
                                {toast !== "" && (
                                    <View style={{
                                        backgroundColor: ColorPath.lightgreen, top: hp(0.5),
                                        position: "absolute",
                                        alignSelf: "center",
                                        paddingHorizontal: 20,
                                        paddingVertical: 10,
                                        borderRadius: 8,
                                        zIndex: 9999
                                    }}>
                                        <Text style={{ fontSize: 12, color: ColorPath.darkblack }}>{toast}</Text>
                                    </View>
                                )}
                            </>
                        ) : (
                            <>
                                {toast !== "" && (
                                    <View style={{
                                        backgroundColor: ColorPath.lightgreen, top: hp(0.5),
                                        position: "absolute",
                                        alignSelf: "center",
                                        paddingHorizontal: 20,
                                        paddingVertical: 10,
                                        borderRadius: 8,
                                        zIndex: 9999
                                    }}>
                                        <Text style={{ fontSize: 12, color: ColorPath.darkblack }}>{toast}</Text>
                                    </View>
                                )}
                            </>
                        )}
                    </>
                ) : null}
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <TouchableOpacity
                        onPress={() => navigation.navigate('SearchScreen', { initialTab: 'futures' })}
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            marginTop: hp(1),
                        }}
                    >
                        {symbol === '' ? (
                            <View>
                                <Text
                                    style={[
                                        styles.title,
                                        {
                                            color:
                                                Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                            fontSize: 16,
                                        },
                                    ]}>
                                    {WebSocketUrl === '' ? symbolBTC : currenciesdata?.symbol}
                                </Text>
                            </View>
                        ) : (
                            <View style={{ alignItems: 'center' }}>
                                <Text
                                    style={[
                                        styles.title,
                                        {
                                            color:
                                                Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                            fontSize: 16,
                                        },
                                    ]}>
                                    {symbol}
                                </Text>
                            </View>
                        )}
                        <Image
                            source={ImagePath.Downaero}
                            style={{
                                tintColor:
                                    Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                width: wp(3),
                                height: hp(1.5),
                                resizeMode: 'contain',
                                marginLeft: wp(1),
                            }}
                        />
                    </TouchableOpacity>
                    <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center' }}>
                        <View style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            backgroundColor: Theme === 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4,
                            borderRadius: 24,
                            width: wp(24),
                            height: hp(4),
                            marginRight: wp(4),
                        }}>

                            {/* 🔥 Animated Circle */}
                            <RNAnimated.View
                                style={{
                                    position: 'absolute',
                                    width: wp(12),
                                    height: hp(4),
                                    backgroundColor: Theme === 'Dark' ? ColorPath.blue : ColorPath.white,
                                    borderRadius: 24,
                                    transform: [{ translateX }],
                                }}
                            />

                            {/* 🔹 Chart Button */}
                            <TouchableOpacity
                                onPress={() => handleInlineToggle(true)}
                                activeOpacity={0.7}
                                style={{
                                    flex: 1,
                                    justifyContent: 'center',
                                    alignItems: 'center',
                                    zIndex: 1,
                                }}
                            >
                                <Image
                                    source={Theme == 'Dark'
                                        ? ImagePath.stockmarket
                                        : ImagePath.stockmarketdark}
                                    style={{
                                        width: wp(4.2),
                                        height: hp(2.2),
                                        resizeMode: 'contain',
                                        tintColor: inlineChartMode
                                            ? Theme === 'Dark' ? ColorPath.white : ColorPath.darkblack
                                            : (Theme === 'Dark' ? ColorPath.white : ColorPath.darkblack)
                                    }}
                                />
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => handleInlineToggle(false)}
                                activeOpacity={0.7}
                                style={{
                                    flex: 1,
                                    justifyContent: 'center',
                                    alignItems: 'center',
                                    zIndex: 1,
                                }}
                            >
                                <Image
                                    source={ImagePath.document_icon}
                                    style={{
                                        width: wp(3.8),
                                        height: hp(2),
                                        resizeMode: 'contain',
                                        tintColor: !inlineChartMode
                                            ? Theme === 'Dark' ? ColorPath.white : ColorPath.darkblack
                                            : (Theme === 'Dark' ? ColorPath.white : ColorPath.darkblack),
                                        marginRight: wp(3)
                                    }}
                                />
                            </TouchableOpacity>

                        </View>
                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => {
                                if (token) {
                                    onclick();
                                } else {
                                    navigation.navigate('TokenNull');
                                }
                            }}>
                            <Image
                                source={changeFav ? ImagePath.STAR : ImagePath.stargray}
                                style={{
                                    width: wp(5), height: hp(2.5),
                                    resizeMode: 'contain', tintColor: Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                                }}
                            />
                        </TouchableOpacity>
                    </View>
                </View>
                {(inlineChartMode || inlineChartPreload) && (
                    <View
                        style={{
                            marginTop: inlineChartMode ? hp(1.5) : 0,
                            marginHorizontal: inlineChartMode ? wp(-4) : 0,
                            height: inlineChartMode ? hp(79) : 1,
                            borderRadius: inlineChartMode ? 10 : 0,
                            overflow: inlineChartMode ? 'hidden' : 'visible',
                            backgroundColor: Theme === 'Dark' ? ColorPath.darkblack : ColorPath.white,
                            opacity: inlineChartMode ? 1 : 0,
                            position: inlineChartMode ? 'relative' : 'absolute',
                            left: inlineChartMode ? undefined : -9999,
                            top: inlineChartMode ? undefined : -9999,
                        }}
                        pointerEvents={inlineChartMode ? 'auto' : 'none'}
                    >
                        <FutureChart
                            embedded
                            hideHeader
                            route={{ params: { currenciesdata: inlineChartCurrenciesData } }}
                            navigation={navigation}
                            onSelectSide={(side) => {
                                setInlineChartMode(false);
                                setChange(side === 'BUY' ? 1 : 2);
                            }}
                        />
                    </View>
                )}
                <ScrollView
                    style={{ display: inlineChartMode ? 'none' : 'flex', marginHorizontal: -wp(4) }}
                    contentContainerStyle={{ paddingHorizontal: wp(4) }}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    <View style={{ flexDirection: 'row', marginTop: hp(1), width: wp(49), justifyContent: 'space-between' }}>
                        <TouchableOpacity
                            onPress={() => {
                                if (token) {
                                    setModalVisibleCross(true)
                                } else {
                                    navigation.navigate('TokenNull')
                                }
                            }}
                            activeOpacity={0.8}
                            style={[styles.crossbutton, {
                                borderColor: Theme == 'Dark'
                                    ? ColorPath.borderDark :
                                    ColorPath.borderLight,
                            }]}>
                            <Text
                                style={[styles.crossbuttonText, {
                                    color: Theme == 'Dark' ?
                                        ColorPath.lightgray4
                                        : ColorPath.gray2,
                                }]}>
                                {margin_mode === 'ISOLATED_MARGIN' ? 'Isolated' : 'Cross'}
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            onPress={() => {
                                if (token) {
                                    Get_Leverage(token);
                                    setModalVisible_2x(true)
                                } else {
                                    navigation.navigate('TokenNull')
                                }
                            }}
                            activeOpacity={0.8}
                            style={[styles.crossbutton, {
                                borderColor: Theme == 'Dark'
                                    ? ColorPath.borderDark :
                                    ColorPath.borderLight,
                            }]}>
                            {margin_mode === 'ISOLATED_MARGIN' && positionModeType === 'Hedge' && (<>
                                <Text
                                    style={[styles.crossbuttonText, {
                                        color: Theme == 'Dark' ?
                                            ColorPath.lightgray4
                                            : ColorPath.gray2,
                                        marginLeft: wp(1),
                                    }]}>
                                    {token ? leverageLong : '20'}x / {token ? leverageShort : '20'}x
                                </Text>
                            </>)}
                            {!(margin_mode === 'ISOLATED_MARGIN' && positionModeType === 'Hedge') && (
                                <Text
                                    style={[styles.crossbuttonText, {
                                        color: Theme == 'Dark' ?
                                            ColorPath.lightgray4
                                            : ColorPath.gray2,
                                    }]}>
                                    {token ? leverage : '20'}x
                                </Text>
                            )}
                        </TouchableOpacity>
                    </View>
                    <View
                        style={{
                            flexDirection: 'row',
                            marginTop: hp(1),
                        }}>
                        <View style={{ flex: 1 }}>
                            {/* <View
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    marginTop: hp(1),
                                }}>
                                <TouchableOpacity
                                    onPress={() => {
                                        setChange(1);
                                        setAmountBuy('');
                                        setAmountLimitBuy('');
                                        setTotAmtMarket('');
                                        setStopPriceBuy('');
                                        setErrorBalanceBuy('');
                                    }}
                                    style={[
                                        styles.button,
                                        {
                                            borderTopLeftRadius: 10,
                                            borderBottomLeftRadius: 10,
                                            backgroundColor:
                                                Theme == 'Dark'
                                                    ? change == 1
                                                        ? Theme === 'Dark' ? ColorPath.green : ColorPath.light_green
                                                        : ColorPath.bluedark
                                                    : change == 1
                                                        ? Theme === 'Dark' ? ColorPath.green : ColorPath.light_green
                                                        : ColorPath.lightgray,
                                        },
                                    ]}>
                                    <Text
                                        style={[
                                            styles.buttontext,
                                            {
                                                color:
                                                    Theme == 'Dark'
                                                        ? change == 1
                                                            ? ColorPath.white
                                                            : ColorPath.lightgray2
                                                        : change == 1
                                                            ? ColorPath.white
                                                            : ColorPath.gray,
                                            },
                                        ]}>
                                        Long
                                    </Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    onPress={() => {
                                        setChange(2);
                                        setAmountsell('');
                                        setAmountLimitSell('');
                                        setTotAmtMarketSell('');
                                        setStopPriceSell('');
                                        setErrorBalanceBuy('');
                                    }}
                                    style={[
                                        styles.button,
                                        {
                                            backgroundColor:
                                                Theme == 'Dark'
                                                    ? change == 1
                                                        ? ColorPath.bluedark
                                                        : Theme === 'Dark' ? ColorPath.red : ColorPath.light_red
                                                    : change == 1
                                                        ? ColorPath.lightgray
                                                        : Theme === 'Dark' ? ColorPath.red : ColorPath.light_red,
                                            borderTopRightRadius: 10,
                                            borderBottomRightRadius: 10,
                                        },
                                    ]}>
                                    <Text
                                        style={[
                                            styles.buttontext,
                                            {
                                                color:
                                                    Theme == 'Dark'
                                                        ? change == 1
                                                            ? ColorPath.gray
                                                            : ColorPath.white
                                                        : change == 1
                                                            ? ColorPath.gray
                                                            : ColorPath.white,
                                            },
                                        ]}>
                                        Short
                                    </Text>
                                </TouchableOpacity>
                            </View> */}
                            <TouchableOpacity
                                onPress={() => {
                                    changeModalVisibility(true);
                                }}
                                style={{
                                    backgroundColor:
                                        Theme == 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4,
                                    borderRadius: 3,
                                    width: wp(50),
                                    paddingVertical: hp(0.4),
                                    alignItems: 'center',
                                    marginTop: hp(2),
                                    flexDirection: 'row',
                                    paddingHorizontal: wp(3),
                                }}>
                                <View style={{ alignItems: 'flex-end', flex: 1.3 }}>
                                    <Text
                                        style={{
                                            color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                            fontSize: 15,
                                        }}>
                                        {selectData}
                                    </Text>
                                </View>
                                <View style={{ flex: 1, alignItems: 'flex-end' }}>
                                    <Image
                                        source={isModalVisible ? ImagePath.uparrow : ImagePath.Downaero}
                                        style={{
                                            tintColor:
                                                Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray,
                                            width: wp(3),
                                            height: hp(1.5),
                                            resizeMode: 'contain',
                                        }}
                                    />
                                </View>
                            </TouchableOpacity>
                            {
                                (selectData === 'Limit' || selectData === 'Stop Limit') && (
                                    <View>
                                        {selectData === 'Stop Limit' && (
                                            <View>
                                                <Text
                                                    style={{
                                                        color: Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        marginTop: hp(2),
                                                        fontSize: 15,
                                                    }}>
                                                    Stop Price USDT
                                                </Text>
                                                <View
                                                    style={{
                                                        flexDirection: 'row',
                                                        alignItems: 'center',
                                                        marginTop: hp(0.5),
                                                        borderWidth: 1,
                                                        borderColor: focusedFuturesInput === 'stopLimitPrice' ? ColorPath.lightgreen : 'transparent',
                                                        borderRadius: 8,
                                                        overflow: 'hidden',
                                                    }}>
                                                    <TextInput
                                                        placeholder="Stop Price (USDT)"
                                                        keyboardType="decimal-pad"
                                                        placeholderTextColor={
                                                            Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                                                        }
                                                        onFocus={() => setFocusedFuturesInput('stopLimitPrice')}
                                                        onBlur={() => setFocusedFuturesInput('')}
                                                        style={[
                                                            styles.inputbox,
                                                            {
                                                                width: '100%',
                                                                backgroundColor:
                                                                    Theme == 'Dark'
                                                                        ? ColorPath.bluedark
                                                                        : ColorPath.lightgray4,
                                                                color:
                                                                    Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                            },
                                                        ]}
                                                        maxLength={MaxLengthStopPrice()}
                                                        value={stopPrice}
                                                        onChangeText={handleStopPriceChange}
                                                        returnKeyType='done'
                                                    />
                                                </View>
                                            </View>
                                        )}
                                        <Text
                                            style={{
                                                color: Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                marginTop: hp(2),
                                                fontSize: 15,
                                            }}>
                                            Price USDT
                                        </Text>
                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                marginTop: hp(0.5),
                                                borderWidth: 1,
                                                borderColor: focusedFuturesInput === 'limitPrice' ? ColorPath.lightgreen : 'transparent',
                                                borderRadius: 8,
                                                overflow: 'hidden',
                                            }}>
                                            <TouchableOpacity
                                                onPress={() => {
                                                    priceminus();
                                                }}
                                                style={{
                                                    backgroundColor:
                                                        Theme == 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4,
                                                    width: wp(7),
                                                    height: hp(5),
                                                    borderTopLeftRadius: 8,
                                                    borderBottomLeftRadius: 8,
                                                    justifyContent: 'center',
                                                    alignItems: 'center',
                                                }}>
                                                <Text
                                                    style={{
                                                        fontSize: 30,
                                                        color:
                                                            Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        marginTop: hp(-0.5),
                                                    }}>
                                                    -
                                                </Text>
                                            </TouchableOpacity>
                                            <TextInput
                                                placeholder="Price (USDT)"
                                                keyboardType="decimal-pad"
                                                placeholderTextColor={
                                                    Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                                                }
                                                onFocus={() => setFocusedFuturesInput('limitPrice')}
                                                onBlur={() => setFocusedFuturesInput('')}
                                                style={[
                                                    styles.inputbox,
                                                    {
                                                        backgroundColor:
                                                            Theme == 'Dark'
                                                                ? ColorPath.bluedark
                                                                : ColorPath.lightgray4,
                                                        color:
                                                            Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                    },
                                                ]}
                                                maxLength={MaxLengthPrice()}
                                                value={pricebuy}
                                                onChangeText={handlePriceChange}
                                                returnKeyType='done'
                                            />
                                            <TouchableOpacity
                                                onPress={() => {
                                                    priceplus();
                                                }}
                                                style={{
                                                    backgroundColor:
                                                        Theme == 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4,
                                                    width: wp(7),
                                                    height: hp(5),
                                                    borderTopRightRadius: 8,
                                                    borderBottomRightRadius: 8,
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                }}>
                                                <Text
                                                    style={{
                                                        fontSize: 25,
                                                        color:
                                                            Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                    }}>
                                                    +
                                                </Text>
                                            </TouchableOpacity>
                                        </View>

                                        <View style={{ marginTop: hp(2) }}>
                                            <Text
                                                style={{
                                                    color:
                                                        Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                    fontSize: 15,
                                                }}>
                                                Amount {WebSocketUrl === '' ? 'BTC' : currenciesdata?.base_coin}
                                            </Text>
                                            <View
                                                style={{
                                                    flexDirection: 'row',
                                                    alignItems: 'center',
                                                    marginTop: hp(0.5),
                                                    borderWidth: 1,
                                                    borderColor: focusedFuturesInput === 'limitAmount' ? ColorPath.lightgreen : 'transparent',
                                                    borderRadius: 8,
                                                    overflow: 'hidden',
                                                }}>
                                                <TextInput
                                                    placeholder={'Amount'}
                                                    keyboardType="decimal-pad"
                                                    placeholderTextColor={
                                                        Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                                                    }
                                                    onFocus={() => setFocusedFuturesInput('limitAmount')}
                                                    onBlur={() => setFocusedFuturesInput('')}
                                                    style={[
                                                        styles.inputbox_takeProfit,
                                                        {
                                                            backgroundColor:
                                                                Theme == 'Dark'
                                                                    ? ColorPath.bluedark
                                                                    : ColorPath.lightgray4,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                        },
                                                    ]}
                                                    maxLength={MaxLengthAmt()}
                                                    value={amountbuy}
                                                    onChangeText={handleAmount}
                                                    returnKeyType='done'
                                                />
                                                <TouchableOpacity
                                                    onPress={() => { setModalVisible_usdt(true) }}
                                                    style={{
                                                        backgroundColor: Theme == 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4,
                                                        width: wp(18.5),
                                                        height: hp(5),
                                                        borderTopRightRadius: 8,
                                                        borderBottomRightRadius: 8,
                                                        alignItems: 'center',
                                                        flexDirection: 'row',
                                                        justifyContent: 'center',
                                                        paddingHorizontal: wp(3),
                                                        position: 'relative',
                                                    }}
                                                >
                                                    <View
                                                        style={{
                                                            position: 'absolute',
                                                            left: 0,
                                                            top: 8,
                                                            bottom: 8,
                                                            width: 1,
                                                            backgroundColor: Theme == 'Dark' ? ColorPath.borderDark : ColorPath.borderLight,
                                                            borderRadius: 1,
                                                        }}
                                                    />

                                                    <Text style={[styles.price, {
                                                        color: Theme ==
                                                            'Dark' ? ColorPath.lightgray : ColorPath.gray, fontSize: 13

                                                    }]}>{selectData_usdt}</Text>
                                                    <Image source={ImagePath.Downaero} style={{
                                                        tintColor:
                                                            Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray,
                                                        width: wp(2),
                                                        height: hp(1), marginTop: hp(-0.3),
                                                        resizeMode: 'contain', marginLeft: wp(1.5)
                                                    }} />
                                                </TouchableOpacity>
                                            </View>


                                            {amountError !== '' && (
                                                <Text style={{ color: 'red', marginTop: 4, fontSize: 12 }}>
                                                    {amountError}
                                                </Text>
                                            )}

                                            <CustomSlider
                                                style={{ width: '100%', height: 40 }}
                                                minimumValue={0}
                                                maximumValue={isFinite(maxValue) && !isNaN(maxValue) ? maxValue : 0}
                                                value={parseFloat(amountbuy) || 0}
                                                Theme={Theme}
                                                activeColor={ColorPath.lightgreen}
                                                onValueChange={(value) => {
                                                    handleAmount(value.toString());
                                                }}
                                                onSlidingComplete={(value) => {
                                                    handleAmount(value.toString());
                                                }}
                                            />
                                        </View>

                                        <TouchableOpacity onPress={() => { setTake_profit_loss(!take_profit_loss) }} style={{ marginTop: hp(2), flexDirection: 'row', alignItems: 'center' }}>
                                            <Image
                                                source={take_profit_loss ? ImagePath.radiobuttonfill : ImagePath.radiobutton}
                                                style={{ height: hp(1.5), width: wp(3), marginRight: wp(1), resizeMode: 'contain' }} />
                                            <Text
                                                style={[
                                                    styles.price,
                                                    {
                                                        fontSize: 12,
                                                        color:
                                                            Theme == 'Dark' ? ColorPath.lightgray :
                                                                ColorPath.gray, borderBottomColor: 1,
                                                        borderColor: Theme == 'Dark'
                                                            ? ColorPath.borderDark : ColorPath.borderLight
                                                    },
                                                ]}>
                                                TP/SL
                                            </Text>
                                        </TouchableOpacity>

                                        {take_profit_loss && (
                                            <>
                                                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: hp(1.5) }}>
                                                    <TextInput
                                                        placeholder="Take Profit"
                                                        keyboardType="decimal-pad"
                                                        placeholderTextColor={
                                                            Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                                                        }
                                                        style={[
                                                            styles.inputbox_takeProfit,
                                                            {
                                                                backgroundColor:
                                                                    Theme == 'Dark'
                                                                        ? ColorPath.bluedark
                                                                        : ColorPath.lightgray4,
                                                                color:
                                                                    Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                                width: wp(48), borderRadius: 8
                                                            },
                                                        ]}
                                                        maxLength={MaxLengthPrice_take_profit()}
                                                        onChangeText={(text) => {
                                                            handlePriceChange_take_profit(text, position_item);
                                                        }}
                                                        value={take_profit_price}
                                                        returnKeyType='done'
                                                    />
                                                </View>

                                                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: hp(1.5) }}>

                                                    <TextInput
                                                        placeholder="Stop Loss"
                                                        keyboardType="decimal-pad"
                                                        placeholderTextColor={
                                                            Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                                                        }
                                                        style={[
                                                            styles.inputbox_takeProfit,
                                                            {
                                                                backgroundColor:
                                                                    Theme == 'Dark'
                                                                        ? ColorPath.bluedark
                                                                        : ColorPath.lightgray4,
                                                                color:
                                                                    Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                                width: wp(48), borderRadius: 8

                                                            },
                                                        ]}
                                                        maxLength={MaxLengthPrice_stop_loss()}
                                                        onChangeText={(text) => {
                                                            handlePriceChange_stop_loss(text, position_item);
                                                        }}
                                                        value={stop_loss_price}
                                                        returnKeyType='done'
                                                    />
                                                </View>
                                            </>
                                        )}
                                        {positionModeType !== 'Hedge' && (
                                            <TouchableOpacity
                                                onPress={() => setReduce_only(!reduce_only)}
                                                style={{ marginTop: hp(2), flexDirection: 'row', alignItems: 'center' }}
                                            >
                                                <Image
                                                    source={reduce_only ? ImagePath.radiobuttonfill : ImagePath.radiobutton}
                                                    style={{ height: hp(1.5), width: wp(3), marginRight: wp(1), resizeMode: 'contain' }} />
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color: Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}
                                                >
                                                    Reduce Only
                                                </Text>
                                            </TouchableOpacity>
                                        )}
                                        <View >

                                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                                <TouchableOpacity onPress={() => {
                                                    setPost_only(!post_only)
                                                }} style={{ marginTop: hp(2), flexDirection: 'row', alignItems: 'center' }}>
                                                    <Image
                                                        source={post_only ? ImagePath.radiobuttonfill : ImagePath.radiobutton}
                                                        style={{ height: hp(1.5), width: wp(3), marginRight: wp(1), resizeMode: 'contain' }} />
                                                    <Text
                                                        style={[
                                                            styles.price,
                                                            {
                                                                fontSize: 12,
                                                                color:
                                                                    Theme == 'Dark' ? ColorPath.lightgray :
                                                                        ColorPath.gray, borderBottomColor: 1,
                                                                borderColor: Theme == 'Dark'
                                                                    ? ColorPath.borderDark : ColorPath.borderLight
                                                            },
                                                        ]}>
                                                        Post Only
                                                    </Text>
                                                </TouchableOpacity>

                                                <TouchableOpacity
                                                    ref={buttonRef}
                                                    onPress={() => {
                                                        if (!post_only) {
                                                            openDropdown();
                                                        }
                                                    }}
                                                    disabled={post_only}
                                                    style={{
                                                        backgroundColor:
                                                            Theme == 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4,
                                                        borderRadius: 5,
                                                        width: wp(18),
                                                        paddingVertical: hp(0.3),
                                                        alignItems: 'center',
                                                        marginTop: hp(2),
                                                        flexDirection: 'row',
                                                        paddingHorizontal: wp(3),
                                                        opacity: post_only ? 0.5 : 1,

                                                    }}>
                                                    <View style={{ alignItems: 'flex-end', flex: 1.3 }}>
                                                        <Text
                                                            style={{
                                                                color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                                fontSize: 13,
                                                            }}>
                                                            {selectData1}
                                                        </Text>
                                                    </View>
                                                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                                                        <Image
                                                            source={isModalVisible1 ? ImagePath.uparrow : ImagePath.Downaero}
                                                            style={{
                                                                tintColor:
                                                                    Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray,
                                                                width: wp(2),
                                                                height: hp(1),
                                                                resizeMode: 'contain',
                                                            }}
                                                        />
                                                    </View>
                                                </TouchableOpacity>
                                            </View>
                                            <Modal
                                                transparent={true}
                                                animationType="fade"
                                                visible={isModalVisible1}
                                                onRequestClose={() => changeModalVisibility1(false)}
                                            >
                                                <TouchableOpacity
                                                    activeOpacity={1}
                                                    style={{ flex: 1 }}
                                                    onPress={() => changeModalVisibility1(false)}
                                                >
                                                    <View
                                                        style={{
                                                            position: 'absolute',
                                                            top: buttonCoords.y,
                                                            left: buttonCoords.x - wp(32),
                                                            backgroundColor: Theme === 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4,
                                                            borderRadius: 5,
                                                            width: wp(51),
                                                            alignItems: 'center',
                                                            paddingBottom: hp(1),
                                                            zIndex: 999,
                                                            marginTop: hp(1),
                                                        }}
                                                    >
                                                        <ScrollView>{OptionList1}</ScrollView>
                                                    </View>
                                                </TouchableOpacity>
                                            </Modal>
                                        </View>

                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                marginTop: hp(2),
                                            }}>
                                            <View style={{ flex: 1 }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    Cost
                                                </Text>
                                            </View>
                                            <View
                                                style={{
                                                    flexDirection: 'row',
                                                    justifyContent: 'flex-end',
                                                    flex: 1.8,
                                                    alignItems: 'center',
                                                }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    {truncateDecimal(
                                                        token === '' ? '0.0000' : isNaN(buyCost) ? '0.0000' : Number(buyCost),
                                                        WebSocketUrl === '' ? Number(totprice_amut_decimal_BTC) : Number(totprice_amut_decimal),
                                                    ).toFixed(WebSocketUrl === '' ? Number(totprice_amut_decimal_BTC) : Number(totprice_amut_decimal))}
                                                </Text>
                                            </View>
                                        </View>

                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                marginTop: hp(0.5),
                                            }}>
                                            <View style={{ flex: 1 }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    {selectData_usdt === 'USDT' ? 'Quantity' : 'Value'}
                                                </Text>
                                            </View>
                                            <View
                                                style={{
                                                    flexDirection: 'row',
                                                    justifyContent: 'flex-end',
                                                    flex: 1.8,
                                                    alignItems: 'center',
                                                }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    {truncateDecimal(
                                                        token === '' ? '0.0000' : Number(buyValue),
                                                        WebSocketUrl === '' ? Number(totprice_amut_decimal_BTC) : Number(totprice_amut_decimal),
                                                    ).toFixed(WebSocketUrl === '' ? Number(totprice_amut_decimal_BTC) : Number(totprice_amut_decimal))}
                                                </Text>
                                            </View>
                                        </View>

                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                justifyContent: 'flex-end',
                                                flex: 1.2,
                                                alignItems: 'center',
                                            }}
                                        >
                                            <View style={{ flex: 1 }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    Est. Liq Price
                                                </Text>
                                            </View>
                                            {showResult ? (
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color: Theme === 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                            fontFamily: FontPath.Poppins_Medium,
                                                        },
                                                    ]}
                                                >
                                                    {Number(liquidation_price).toFixed(WebSocketUrl === '' ? price_decimal_btc : currenciesdata?.price_decimal)}
                                                </Text>
                                            ) : (
                                                <TouchableOpacity
                                                    disabled={
                                                        amountbuy === '' || parseFloat(amountbuy) <= 0 ||
                                                        pricebuy === '' || parseFloat(pricebuy) <= 0
                                                    }
                                                    style={{
                                                        opacity:
                                                            amountbuy === '' || parseFloat(amountbuy) <= 0 ||
                                                                pricebuy === '' || parseFloat(pricebuy) <= 0
                                                                ? 0.7
                                                                : 1,
                                                    }}
                                                    onPress={() => {
                                                        if (token) {
                                                            setShowResult(true);
                                                            Liq_Price(sideBuy);
                                                        }
                                                        else {
                                                            setShowResult(true);
                                                        }
                                                    }}
                                                >
                                                    <Text
                                                        style={[
                                                            styles.price,
                                                            {
                                                                fontSize: 12,
                                                                color:
                                                                    amountbuy === '' || parseFloat(amountbuy) <= 0 ||
                                                                        pricebuy === '' || parseFloat(pricebuy) <= 0
                                                                        ? '#888'
                                                                        : '#EFB911',
                                                                fontFamily: FontPath.Poppins_Medium,
                                                            },
                                                        ]}
                                                    >
                                                        Calculate
                                                    </Text>
                                                </TouchableOpacity>
                                            )}
                                        </View>

                                        {token ? (
                                            <TouchableOpacity
                                                onPress={() => {
                                                    Keyboard.dismiss();
                                                    if (selectData === 'Stop Limit' && !validators.checkRequire('Stop Price', stopPrice, showToast)) {
                                                        return;
                                                    }
                                                    if (selectData === 'Stop Limit' && Number(stopPrice) === 0) {
                                                        setToast('Stop Price should be greater than 0');
                                                        return;
                                                    }
                                                    if (
                                                        validators.checkRequire('Amount', amountbuy, showToast) &&
                                                        validators.checkRequire('Price', pricebuy, showToast)) {
                                                        // Common validations (dono case me same)
                                                        if (Number(pricebuy) === 0) {
                                                            setToast('Price should be greater than 0');
                                                            return;
                                                        }

                                                        if (Number(amountbuy) === 0) {
                                                            setToast('Amount should be greater than 0');
                                                            return;
                                                        }

                                                        let minQty;
                                                        let minQtyDecimals;

                                                        if (selectData_usdt === 'USDT') {
                                                            minQty = minQtyValue;
                                                            minQtyDecimals = WebSocketUrl === '' ? qty_decimal_btc : currenciesdata?.quantity_decimal ?? currenciesdata?.qty_decimal;
                                                        } else {
                                                            minQty = mini_OrderQty;
                                                            minQtyDecimals = WebSocketUrl === '' ? price_decimal_btc : currenciesdata?.price_decimal;
                                                        }

                                                        if (Number(amountbuy) < minQty) {
                                                            setToast(
                                                                'Minimum order quantity is ' +
                                                                Number(minQty).toFixed(minQtyDecimals)
                                                            );
                                                            return;
                                                        }

                                                        if (Number(buyCost) > Number(balance)) {
                                                            setToast('Insufficient balance');
                                                            return;
                                                        }

                                                        place_order(sideBuy);
                                                        Keyboard.dismiss();
                                                    }
                                                }
                                                }

                                                style={[
                                                    styles.greenbox,
                                                    {
                                                        backgroundColor: ColorPath.lightgreen,
                                                    },
                                                ]}>
                                                <Text style={[styles.buttontext, { fontSize: 15, }]}>Buy/Long</Text>
                                            </TouchableOpacity>
                                        ) : (
                                            <>
                                                <TouchableOpacity
                                                    onPress={() => {
                                                        Keyboard.dismiss();
                                                        navigation.navigate('Login');
                                                    }}
                                                    style={[
                                                        styles.greenbox,
                                                        {
                                                            backgroundColor: ColorPath.lightgreen,
                                                        },
                                                    ]}>
                                                    <Text style={[styles.buttontext, { fontSize: 15 }]}>Login / SignUp</Text>
                                                </TouchableOpacity>
                                            </>
                                        )}
                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                marginTop: hp(2),
                                            }}>
                                            <View style={{ flex: 1 }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    Cost
                                                </Text>
                                            </View>
                                            <View
                                                style={{
                                                    flexDirection: 'row',
                                                    justifyContent: 'flex-end',
                                                    flex: 1.8,
                                                    alignItems: 'center',
                                                }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    {truncateDecimal(
                                                        token === '' ? '0.0000' : isNaN(sellCost) ? '0.0000' : Number(sellCost),
                                                        WebSocketUrl === '' ? Number(totprice_amut_decimal_BTC) : Number(totprice_amut_decimal),
                                                    ).toFixed(WebSocketUrl === '' ? Number(totprice_amut_decimal_BTC) : Number(totprice_amut_decimal))}
                                                </Text>
                                            </View>
                                        </View>

                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                marginTop: hp(0.5),
                                            }}>
                                            <View style={{ flex: 1 }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    {selectData_usdt === 'USDT' ? 'Quantity' : 'Value'}
                                                </Text>
                                            </View>
                                            <View
                                                style={{
                                                    flexDirection: 'row',
                                                    justifyContent: 'flex-end',
                                                    flex: 1.8,
                                                    alignItems: 'center',
                                                }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    {truncateDecimal(
                                                        token === '' ? '0.0000' : Number(sellValue),
                                                        WebSocketUrl === '' ? Number(totprice_amut_decimal_BTC) : Number(totprice_amut_decimal),
                                                    ).toFixed(WebSocketUrl === '' ? Number(totprice_amut_decimal_BTC) : Number(totprice_amut_decimal))}
                                                </Text>
                                            </View>
                                        </View>
                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                justifyContent: 'flex-end',
                                                flex: 1.2,
                                                alignItems: 'center',
                                            }}
                                        >
                                            <View style={{ flex: 1 }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    Est. Liq Price
                                                </Text>
                                            </View>
                                            {showResultSell ? (
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color: Theme === 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                            fontFamily: FontPath.Poppins_Medium,
                                                        },
                                                    ]}
                                                >
                                                    {Number(liquidation_price_sell).toFixed(WebSocketUrl === '' ? price_decimal_btc : currenciesdata?.price_decimal)}
                                                </Text>
                                            ) : (
                                                <TouchableOpacity
                                                    disabled={
                                                        amountbuy === '' || parseFloat(amountbuy) <= 0 ||
                                                        pricebuy === '' || parseFloat(pricebuy) <= 0
                                                    }
                                                    style={{
                                                        opacity:
                                                            amountbuy === '' || parseFloat(amountbuy) <= 0 ||
                                                                pricebuy === '' || parseFloat(pricebuy) <= 0
                                                                ? 0.7
                                                                : 1,
                                                    }}
                                                    onPress={() => {
                                                        if (token) {
                                                            setShowResultSell(true);
                                                            Liq_Price_Sell(sideSell);
                                                        } else {
                                                            setShowResultSell(true);
                                                        }

                                                    }}
                                                >
                                                    <Text
                                                        style={[
                                                            styles.price,
                                                            {
                                                                fontSize: 12,
                                                                color:
                                                                    amountbuy === '' || parseFloat(amountbuy) <= 0 ||
                                                                        pricebuy === '' || parseFloat(pricebuy) <= 0
                                                                        ? '#888'
                                                                        : '#EFB911',
                                                                fontFamily: FontPath.Poppins_Medium,
                                                            },
                                                        ]}
                                                    >
                                                        Calculate
                                                    </Text>
                                                </TouchableOpacity>
                                            )}
                                        </View>

                                        {token ? (
                                            <>
                                                <TouchableOpacity
                                                    onPress={() => {
                                                        Keyboard.dismiss();
                                                        if (selectData === 'Stop Limit' && !validators.checkRequire('Stop Price', stopPrice, showToast)) {
                                                            return;
                                                        }
                                                        if (selectData === 'Stop Limit' && Number(stopPrice) === 0) {
                                                            setToast('Stop Price should be greater than 0');
                                                            return;
                                                        }
                                                        if (
                                                            validators.checkRequire('Amount', amountbuy, showToast) &&
                                                            validators.checkRequire('Price', pricebuy, showToast)) {
                                                            if (selectData_usdt == 'USDT') {

                                                                if (Number(pricebuy) === 0) {
                                                                    setToast('Price should be greater than 0');
                                                                    return;
                                                                }

                                                                if (Number(amountbuy) === 0) {
                                                                    setToast('Amount should be greater than 0');
                                                                    return;
                                                                }

                                                                if (minQtyValue > Number(amountbuy)) {
                                                                    setToast(
                                                                        'Minimum order quantity is ' +
                                                                        minQtyValue.toFixed(
                                                                            WebSocketUrl === '' ? qty_decimal_btc : currenciesdata?.qty_decimal
                                                                        )
                                                                    );
                                                                    return;
                                                                }

                                                                if (Number(sellCost) > Number(balance)) {
                                                                    setToast('Insufficient balance');
                                                                    return;
                                                                }

                                                            } else {

                                                                if (Number(pricebuy) === 0) {
                                                                    setToast('Price should be greater than 0');
                                                                    return;
                                                                }

                                                                if (Number(amountbuy) === 0) {
                                                                    setToast('Amount should be greater than 0');
                                                                    return;
                                                                }

                                                                if (mini_OrderQty > Number(amountbuy)) {
                                                                    setToast(
                                                                        'Minimum order quatity is ' +
                                                                        Number(mini_OrderQty).toFixed(
                                                                            WebSocketUrl === ''
                                                                                ? price_decimal_btc
                                                                                : currenciesdata?.price_decimal
                                                                        )
                                                                    );
                                                                    return;
                                                                }

                                                                if (Number(sellCost) > Number(balance)) {
                                                                    setToast('Insufficient balance');
                                                                    return;
                                                                }
                                                            }

                                                            place_order(sideSell);
                                                            Keyboard.dismiss();
                                                        }
                                                    }
                                                    }
                                                    style={[
                                                        styles.greenbox,
                                                        {
                                                            backgroundColor: Theme === 'Dark' ? ColorPath.red : ColorPath.light_red,
                                                        },
                                                    ]}>
                                                    <Text style={[styles.buttontext, { fontSize: 15, }]}>Sell/Short</Text>
                                                </TouchableOpacity>
                                            </>
                                        ) : (
                                            <>
                                                <TouchableOpacity
                                                    onPress={() => {
                                                        Keyboard.dismiss();
                                                        navigation.navigate('Login');
                                                    }}
                                                    style={[
                                                        styles.greenbox,
                                                        {
                                                            backgroundColor: Theme === 'Dark' ? ColorPath.red : ColorPath.light_red,
                                                        },
                                                    ]}>
                                                    <Text style={[styles.buttontext, { fontSize: 15, }]}>Login / SignUp</Text>
                                                </TouchableOpacity>
                                            </>
                                        )}

                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                marginTop: hp(2),
                                            }}>
                                            <View style={{ flex: 1, }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    Available
                                                </Text>
                                            </View>
                                            <View
                                                style={{
                                                    flexDirection: 'row',
                                                    justifyContent: 'flex-end',
                                                    flex: 1.8,
                                                    alignItems: 'center',
                                                }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    {token === '' || isNaN(parseFloat(balance).toFixed(4)) ? '0.0000' : parseFloat(balance).toFixed(4)} USDT
                                                    {/* {
                                                        (() => {
                                                            const val = Number(balance || 0);

                                                            if (!isFinite(val) || val === 0) return '0.000';

                                                            return val.toLocaleString('en-US', {
                                                                useGrouping: false,
                                                                minimumFractionDigits: 3,
                                                                maximumFractionDigits: 10,
                                                            });
                                                        })()
                                                    } USDT */}
                                                </Text>
                                                <TouchableOpacity onPress={() => {
                                                    if (token == null) {
                                                        navigation.navigate('TokenNull');
                                                    } else {
                                                        navigation.navigate('Transfer',
                                                            { spot_futures: 'Futures Wallet' });
                                                    }
                                                }}>
                                                    <Image source={ImagePath.plus_icon} style={[styles.arrowicon, { tintColor: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack, width: hp(3), height: hp(1.5), resizeMode: 'contain' }]} />
                                                </TouchableOpacity>
                                            </View>
                                        </View>
                                    </View>
                                )
                            }

                            {
                                (selectData == 'Market' || selectData == 'Stop Market') && (
                                    <View>
                                        {selectData == 'Stop Market' && (
                                            <View style={{ marginTop: hp(2) }}>
                                                <Text
                                                    style={{
                                                        color: Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        fontSize: 15,
                                                    }}>
                                                    Stop Price USDT
                                                </Text>
                                                <View
                                                    style={{
                                                        flexDirection: 'row',
                                                        alignItems: 'center',
                                                        marginTop: hp(0.5),
                                                        borderWidth: 1,
                                                        borderColor: focusedFuturesInput === 'stopMarketPrice' ? ColorPath.lightgreen : 'transparent',
                                                        borderRadius: 8,
                                                        overflow: 'hidden',
                                                    }}>
                                                    <TextInput
                                                        placeholder="Stop Price (USDT)"
                                                        keyboardType="decimal-pad"
                                                        placeholderTextColor={
                                                            Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                                                        }
                                                        onFocus={() => setFocusedFuturesInput('stopMarketPrice')}
                                                        onBlur={() => setFocusedFuturesInput('')}
                                                        style={[
                                                            styles.inputbox,
                                                            {
                                                                width: '100%',
                                                                backgroundColor:
                                                                    Theme == 'Dark'
                                                                        ? ColorPath.bluedark
                                                                        : ColorPath.lightgray4,
                                                                color:
                                                                    Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                            },
                                                        ]}
                                                        maxLength={MaxLengthStopPrice()}
                                                        value={stopPrice}
                                                        onChangeText={handleStopPriceChange}
                                                        returnKeyType='done'
                                                    />
                                                </View>
                                            </View>
                                        )}
                                        <View style={{ marginTop: hp(2) }}>
                                            <Text
                                                style={{
                                                    color:
                                                        Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                    fontSize: 15,
                                                }}>
                                                Amount {WebSocketUrl === '' ? 'BTC' : currenciesdata?.base_coin}
                                            </Text>
                                            <View
                                                style={{
                                                    flexDirection: 'row',
                                                    alignItems: 'center',
                                                    marginTop: hp(0.5),
                                                    borderWidth: 1,
                                                    borderColor: focusedFuturesInput === 'marketAmount' ? ColorPath.lightgreen : 'transparent',
                                                    borderRadius: 8,
                                                    overflow: 'hidden',
                                                }}>
                                                <TextInput
                                                    placeholder={'Amount'}
                                                    keyboardType="decimal-pad"
                                                    placeholderTextColor={
                                                        Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                                                    }
                                                    onFocus={() => setFocusedFuturesInput('marketAmount')}
                                                    onBlur={() => setFocusedFuturesInput('')}
                                                    style={[
                                                        styles.inputbox_takeProfit,
                                                        {
                                                            backgroundColor:
                                                                Theme == 'Dark'
                                                                    ? ColorPath.bluedark
                                                                    : ColorPath.lightgray4,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                        },
                                                    ]}
                                                    maxLength={MaxLengthAmt()}
                                                    value={amountbuy}
                                                    onChangeText={handleAmount}
                                                    returnKeyType='done'
                                                />
                                                <TouchableOpacity
                                                    onPress={() => { setModalVisible_usdt(true) }}
                                                    style={{
                                                        backgroundColor: Theme == 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4,
                                                        width: wp(18.5),
                                                        height: hp(5),
                                                        borderTopRightRadius: 8,
                                                        borderBottomRightRadius: 8,
                                                        alignItems: 'center',
                                                        flexDirection: 'row',
                                                        justifyContent: 'center',
                                                        paddingHorizontal: wp(3),
                                                        position: 'relative',
                                                    }}
                                                >
                                                    <View
                                                        style={{
                                                            position: 'absolute',
                                                            left: 0,
                                                            top: 8,
                                                            bottom: 8,
                                                            width: 1,
                                                            backgroundColor: Theme == 'Dark' ? ColorPath.borderDark : ColorPath.borderLight,
                                                            borderRadius: 1,
                                                        }}
                                                    />

                                                    <Text style={[styles.price, {
                                                        color: Theme ==
                                                            'Dark' ? ColorPath.lightgray : ColorPath.gray, fontSize: 13

                                                    }]}>{selectData_usdt}</Text>
                                                    <Image source={ImagePath.Downaero} style={{
                                                        tintColor:
                                                            Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray,
                                                        width: wp(2),
                                                        height: hp(1), marginTop: hp(-0.3),
                                                        resizeMode: 'contain', marginLeft: wp(1.5)
                                                    }} />
                                                </TouchableOpacity>
                                            </View>
                                            {amountError !== '' && (
                                                <Text style={{ color: 'red', marginTop: 4, fontSize: 12 }}>
                                                    {amountError}
                                                </Text>
                                            )}

                                            <CustomSlider
                                                style={{ width: '100%', height: 40 }}
                                                minimumValue={0}
                                                maximumValue={isFinite(maxValue) && !isNaN(maxValue) ? maxValue : 0}
                                                value={parseFloat(amountbuy) || 0}
                                                Theme={Theme}
                                                activeColor={ColorPath.lightgreen}
                                                onValueChange={(value) => {
                                                    handleAmount(value.toString());
                                                }}
                                                onSlidingComplete={(value) => {
                                                    handleAmount(value.toString());
                                                }}
                                            />
                                        </View>

                                        <TouchableOpacity onPress={() => { setTake_profit_loss_Mkt(!take_profit_loss_Mkt) }} style={{ marginTop: hp(2), flexDirection: 'row', alignItems: 'center' }}>
                                            <Image
                                                source={take_profit_loss_Mkt ? ImagePath.radiobuttonfill : ImagePath.radiobutton}
                                                style={{ height: hp(1.5), width: wp(3), marginRight: wp(1), resizeMode: 'contain' }} />
                                            <Text
                                                style={[
                                                    styles.price,
                                                    {
                                                        fontSize: 12,
                                                        color:
                                                            Theme == 'Dark' ? ColorPath.lightgray :
                                                                ColorPath.gray, borderBottomColor: 1,
                                                        borderColor: Theme == 'Dark'
                                                            ? ColorPath.borderDark : ColorPath.borderLight
                                                    },
                                                ]}>
                                                TP/SL
                                            </Text>
                                        </TouchableOpacity>

                                        {take_profit_loss_Mkt && (
                                            <>
                                                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: hp(1.5) }}>
                                                    <TextInput
                                                        placeholder="Take Profit"
                                                        keyboardType="decimal-pad"
                                                        placeholderTextColor={
                                                            Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                                                        }
                                                        style={[
                                                            styles.inputbox_takeProfit,
                                                            {
                                                                backgroundColor:
                                                                    Theme == 'Dark'
                                                                        ? ColorPath.bluedark
                                                                        : ColorPath.lightgray4,
                                                                color:
                                                                    Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                                width: wp(48), borderRadius: 8
                                                            },
                                                        ]}
                                                        value={take_profit_price_Mkt}
                                                        maxLength={MaxLengthPrice_take_profit_Mkt()}
                                                        onChangeText={(text) => { handlePriceChange_take_profit_Mkt(text) }}
                                                        returnKeyType='done'
                                                    />
                                                </View>

                                                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: hp(1.5) }}>

                                                    <TextInput
                                                        placeholder="Stop Loss"
                                                        keyboardType="decimal-pad"
                                                        placeholderTextColor={
                                                            Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                                                        }
                                                        style={[
                                                            styles.inputbox_takeProfit,
                                                            {
                                                                backgroundColor:
                                                                    Theme == 'Dark'
                                                                        ? ColorPath.bluedark
                                                                        : ColorPath.lightgray4,
                                                                color:
                                                                    Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                                width: wp(48), borderRadius: 8

                                                            },
                                                        ]}
                                                        value={stop_limit_price_Mkt}
                                                        maxLength={MaxLengthPrice_stop_loss_Mkt()}
                                                        onChangeText={text => handlePriceChange_stop_loss_Mkt(text)}
                                                        returnKeyType='done'
                                                    />
                                                </View>
                                            </>
                                        )}
                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                marginTop: hp(2),
                                            }}>
                                            <View style={{ flex: 1 }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    Cost
                                                </Text>
                                            </View>
                                            <View
                                                style={{
                                                    flexDirection: 'row',
                                                    justifyContent: 'flex-end',
                                                    flex: 1.8,
                                                    alignItems: 'center',
                                                }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    {truncateDecimal(
                                                        token === '' ? '0.0000' : isNaN(buyCost) ? '0.0000' : Number(buyCost),
                                                        WebSocketUrl === '' ? Number(totprice_amut_decimal_BTC) : Number(totprice_amut_decimal),
                                                    ).toFixed(WebSocketUrl === '' ? Number(totprice_amut_decimal_BTC) : Number(totprice_amut_decimal))}
                                                </Text>
                                            </View>
                                        </View>

                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                marginTop: hp(0.5),
                                            }}>
                                            <View style={{ flex: 1 }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    {selectData_usdt === 'USDT' ? 'Quantity' : 'Value'}
                                                </Text>
                                            </View>
                                            <View
                                                style={{
                                                    flexDirection: 'row',
                                                    justifyContent: 'flex-end',
                                                    flex: 1.8,
                                                    alignItems: 'center',
                                                }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    {truncateDecimal(
                                                        token === '' ? '0.0000' : Number(buyValue),
                                                        WebSocketUrl === '' ? Number(totprice_amut_decimal_BTC) : Number(totprice_amut_decimal),
                                                    ).toFixed(WebSocketUrl === '' ? Number(totprice_amut_decimal_BTC) : Number(totprice_amut_decimal))}
                                                </Text>
                                            </View>
                                        </View>

                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                justifyContent: 'flex-end',
                                                flex: 1.2,
                                                alignItems: 'center',
                                            }}
                                        >
                                            <View style={{ flex: 1 }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    Est. Liq Price
                                                </Text>
                                            </View>
                                            {showResult ? (
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color: Theme === 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                            fontFamily: FontPath.Poppins_Medium,
                                                        },
                                                    ]}
                                                >
                                                    {Number(liquidation_price).toFixed(WebSocketUrl === '' ? price_decimal_btc : currenciesdata?.price_decimal)}
                                                </Text>
                                            ) : (
                                                <TouchableOpacity
                                                    disabled={
                                                        amountbuy === '' || parseFloat(amountbuy) <= 0 ||
                                                        pricebuy === '' || parseFloat(pricebuy) <= 0
                                                    }
                                                    style={{
                                                        opacity:
                                                            amountbuy === '' || parseFloat(amountbuy) <= 0 ||
                                                                pricebuy === '' || parseFloat(pricebuy) <= 0
                                                                ? 0.7
                                                                : 1,
                                                    }}
                                                    onPress={() => {
                                                        if (token) {
                                                            setShowResult(true);
                                                            Liq_Price(sideBuy);
                                                        } else {
                                                            setShowResult(true);
                                                        }
                                                    }}
                                                >
                                                    <Text
                                                        style={[
                                                            styles.price,
                                                            {
                                                                fontSize: 12,
                                                                color:
                                                                    amountbuy === '' || parseFloat(amountbuy) <= 0 ||
                                                                        pricebuy === '' || parseFloat(pricebuy) <= 0
                                                                        ? '#888'
                                                                        : '#EFB911',
                                                                fontFamily: FontPath.Poppins_Medium,
                                                            },
                                                        ]}
                                                    >
                                                        Calculate
                                                    </Text>
                                                </TouchableOpacity>
                                            )}
                                        </View>

                                        {token ? (
                                            <>
                                                <TouchableOpacity
                                                    onPress={() => {
                                                        Keyboard.dismiss();
                                                        if (selectData === 'Stop Market' && !validators.checkRequire('Stop Price', stopPrice, showToast)) {
                                                            return;
                                                        }
                                                        if (selectData === 'Stop Market' && Number(stopPrice) === 0) {
                                                            setToast('Stop Price should be greater than 0');
                                                            return;
                                                        }
                                                        if (validators.checkRequire('Amount', amountbuy, showToast)) {
                                                            if (selectData_usdt == 'USDT') {

                                                                if (Number(amountbuy) === 0) {
                                                                    setToast('Amount should be greater than 0');
                                                                    return;
                                                                }

                                                                if (minQtyValue > Number(amountbuy)) {
                                                                    setToast(
                                                                        'Minimum order quantity is ' +
                                                                        minQtyValue.toFixed(
                                                                            WebSocketUrl === '' ? qty_decimal_btc : currenciesdata?.qty_decimal
                                                                        )
                                                                    );
                                                                    return;
                                                                }

                                                                if (Number(buyCost) > Number(balance)) {
                                                                    setToast('Insufficient balance');
                                                                    return;
                                                                }

                                                            } else {

                                                                if (Number(amountbuy) === 0) {
                                                                    setToast('Amount should be greater than 0');
                                                                    return;
                                                                }

                                                                if (mini_OrderQty > Number(amountbuy)) {
                                                                    setToast(
                                                                        'Minimum order quantity is ' +
                                                                        Number(mini_OrderQty).toFixed(
                                                                            WebSocketUrl === '' ? price_decimal_btc : currenciesdata?.price_decimal
                                                                        )
                                                                    );
                                                                    return;
                                                                }

                                                                if (Number(buyCost) > Number(balance)) {
                                                                    setToast('Insufficient balance');
                                                                    return;
                                                                }
                                                            }
                                                            place_order(sideBuy);
                                                            Keyboard.dismiss();
                                                        }
                                                    }}

                                                    style={[
                                                        styles.greenbox,
                                                        {
                                                            backgroundColor: ColorPath.lightgreen,
                                                        },
                                                    ]}>
                                                    <Text style={[styles.buttontext, { fontSize: 15, }]}>Buy/Long</Text>
                                                </TouchableOpacity>
                                            </>
                                        ) : (
                                            <>
                                                <TouchableOpacity
                                                    onPress={() => {
                                                        Keyboard.dismiss();
                                                        navigation.navigate('Login');
                                                    }}
                                                    style={[
                                                        styles.greenbox,
                                                        {
                                                            backgroundColor: Theme === 'Dark' ? ColorPath.green : ColorPath.light_green,
                                                        },
                                                    ]}>
                                                    <Text style={[styles.buttontext, { fontSize: 15, }]}>Login / SignUp</Text>
                                                </TouchableOpacity>
                                            </>
                                        )}
                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                marginTop: hp(2),
                                            }}>
                                            <View style={{ flex: 1 }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    Cost
                                                </Text>
                                            </View>
                                            <View
                                                style={{
                                                    flexDirection: 'row',
                                                    justifyContent: 'flex-end',
                                                    flex: 1.8,
                                                    alignItems: 'center',
                                                }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    {truncateDecimal(
                                                        token === '' ? '0.0000' : isNaN(sellCost) ? '0.0000' : Number(sellCost),
                                                        WebSocketUrl === '' ? Number(totprice_amut_decimal_BTC) : Number(totprice_amut_decimal),
                                                    ).toFixed(WebSocketUrl === '' ? Number(totprice_amut_decimal_BTC) : Number(totprice_amut_decimal))}

                                                </Text>
                                            </View>
                                        </View>

                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                marginTop: hp(0.5),
                                            }}>
                                            <View style={{ flex: 1 }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    {selectData_usdt === 'USDT' ? 'Quantity' : 'Value'}
                                                </Text>
                                            </View>
                                            <View
                                                style={{
                                                    flexDirection: 'row',
                                                    justifyContent: 'flex-end',
                                                    flex: 1.8,
                                                    alignItems: 'center',
                                                }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    {truncateDecimal(
                                                        token === '' ? '0.0000' : Number(sellValue),
                                                        WebSocketUrl === '' ? Number(totprice_amut_decimal_BTC) : Number(totprice_amut_decimal),
                                                    ).toFixed(WebSocketUrl === '' ? Number(totprice_amut_decimal_BTC) : Number(totprice_amut_decimal))}
                                                </Text>
                                            </View>
                                        </View>
                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                justifyContent: 'flex-end',
                                                flex: 1.2,
                                                alignItems: 'center',
                                            }}
                                        >
                                            <View style={{ flex: 1 }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    Est. Liq Price
                                                </Text>
                                            </View>
                                            {showResultSell ? (
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color: Theme === 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                            fontFamily: FontPath.Poppins_Medium,
                                                        },
                                                    ]}
                                                >
                                                    {Number(liquidation_price_sell).toFixed(WebSocketUrl === '' ? price_decimal_btc : currenciesdata?.price_decimal)}
                                                </Text>
                                            ) : (
                                                <TouchableOpacity
                                                    disabled={
                                                        amountbuy === '' || parseFloat(amountbuy) <= 0 ||
                                                        pricebuy === '' || parseFloat(pricebuy) <= 0
                                                    }
                                                    style={{
                                                        opacity:
                                                            amountbuy === '' || parseFloat(amountbuy) <= 0 ||
                                                                pricebuy === '' || parseFloat(pricebuy) <= 0
                                                                ? 0.7
                                                                : 1,
                                                    }}
                                                    onPress={() => {
                                                        if (token) {
                                                            setShowResultSell(true);
                                                            Liq_Price_Sell(sideSell);
                                                        } else {
                                                            setShowResultSell(true);

                                                        }
                                                    }}
                                                >
                                                    <Text
                                                        style={[
                                                            styles.price,
                                                            {
                                                                fontSize: 12,
                                                                color:
                                                                    amountbuy === '' || parseFloat(amountbuy) <= 0 ||
                                                                        pricebuy === '' || parseFloat(pricebuy) <= 0
                                                                        ? '#888'
                                                                        : '#EFB911',
                                                                fontFamily: FontPath.Poppins_Medium,
                                                            },
                                                        ]}
                                                    >
                                                        Calculate
                                                    </Text>
                                                </TouchableOpacity>
                                            )}
                                        </View>

                                        {token ? (
                                            <>
                                                <TouchableOpacity
                                                    onPress={() => {
                                                        Keyboard.dismiss();
                                                        if (selectData === 'Stop Market' && !validators.checkRequire('Stop Price', stopPrice, showToast)) {
                                                            return;
                                                        }
                                                        if (selectData === 'Stop Market' && Number(stopPrice) === 0) {
                                                            setToast('Stop Price should be greater than 0');
                                                            return;
                                                        }
                                                        if (
                                                            validators.checkRequire('Amount', amountbuy, showToast)) {
                                                            if (selectData_usdt == 'USDT') {

                                                                if (Number(amountbuy) === 0) {
                                                                    setToast('Amount should be greater than 0');
                                                                    return;
                                                                }

                                                                if (minQtyValue > Number(amountbuy)) {
                                                                    setToast(
                                                                        'Minimum order quantity is ' +
                                                                        minQtyValue.toFixed(
                                                                            WebSocketUrl === '' ? qty_decimal_btc : currenciesdata?.qty_decimal
                                                                        )
                                                                    );
                                                                    return;
                                                                }

                                                                if (Number(sellCost) > Number(balance)) {
                                                                    setToast('Insufficient balance');
                                                                    return;
                                                                }

                                                            } else {

                                                                if (Number(amountbuy) === 0) {
                                                                    setToast('Amount should be greater than 0');
                                                                    return;
                                                                }

                                                                if (mini_OrderQty > Number(amountbuy)) {
                                                                    setToast(
                                                                        'Minimum order quantity is ' +
                                                                        Number(mini_OrderQty).toFixed(
                                                                            WebSocketUrl === '' ? qty_decimal_btc : currenciesdata?.qty_decimal
                                                                        )
                                                                    );
                                                                    return;
                                                                }

                                                                if (Number(sellCost) > Number(balance)) {
                                                                    setToast('Insufficient balance');
                                                                    return;
                                                                }
                                                            }

                                                            place_order(sideSell);
                                                            Keyboard.dismiss();
                                                        }

                                                    }}
                                                    style={[
                                                        styles.greenbox,
                                                        {
                                                            backgroundColor: Theme === 'Dark' ? ColorPath.red : ColorPath.light_red,
                                                        },
                                                    ]}>
                                                    <Text style={[styles.buttontext, { fontSize: 15, }]}>Sell/Short</Text>
                                                </TouchableOpacity>
                                            </>
                                        ) : (
                                            <>
                                                <TouchableOpacity
                                                    onPress={() => {
                                                        Keyboard.dismiss();
                                                        navigation.navigate('Login');
                                                    }}
                                                    style={[
                                                        styles.greenbox,
                                                        {
                                                            backgroundColor: Theme === 'Dark' ? ColorPath.red : ColorPath.light_red,
                                                        },
                                                    ]}>
                                                    <Text style={[styles.buttontext, { fontSize: 15, }]}>Login / SignUp</Text>
                                                </TouchableOpacity>
                                            </>
                                        )}

                                        {/* <View
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                marginTop: hp(1.5),
                                            }}>
                                            <View style={{ flex: 1 }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    Margin Bal
                                                </Text>
                                            </View>
                                            <View
                                                style={{
                                                    flexDirection: 'row',
                                                    justifyContent: 'flex-end',
                                                    flex: 1.8,
                                                    alignItems: 'center',
                                                }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    {token === '' || isNaN(margin_balance) ? '0.0000' : parseFloat(margin_balance).toString()} USDT
                                                </Text>
                                            </View>
                                        </View> */}
                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                marginTop: hp(2),
                                            }}>
                                            <View style={{ flex: 1, }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    Available
                                                </Text>
                                            </View>
                                            <View
                                                style={{
                                                    flexDirection: 'row',
                                                    justifyContent: 'flex-end',
                                                    flex: 1.8,
                                                    alignItems: 'center',
                                                }}>
                                                <Text
                                                    style={[
                                                        styles.price,
                                                        {
                                                            fontSize: 12,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                        },
                                                    ]}>
                                                    {token === '' || isNaN(parseFloat(balance).toFixed(4)) ? '0.0000' : parseFloat(balance).toFixed(4)} USDT
                                                    {/* {
                                                        (() => {
                                                            const val = Number(balance || 0);

                                                            if (!isFinite(val) || val === 0) return '0.000';

                                                            return val.toLocaleString('en-US', {
                                                                useGrouping: false,
                                                                minimumFractionDigits: 3,
                                                                maximumFractionDigits: 10,
                                                            });
                                                        })()
                                                    } USDT */}
                                                </Text>
                                                <TouchableOpacity onPress={() => {
                                                    if (token == null) {
                                                        navigation.navigate('TokenNull');
                                                    } else {
                                                        navigation.navigate('Transfer',
                                                            { spot_futures: 'Futures Wallet' });
                                                    }
                                                }}>
                                                    <Image source={ImagePath.plus_icon} style={[styles.arrowicon, { tintColor: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack, width: hp(3), height: hp(1.5), resizeMode: 'contain' }]} />
                                                </TouchableOpacity>
                                            </View>
                                        </View>

                                    </View>
                                )
                            }

                            <Modal
                                transparent={true}
                                animationType="fade"
                                visible={isModalVisible}
                                onRequestClose={() => changeModalVisibility(false)}>
                                <TouchableOpacity
                                    style={{ flex: 1 }}
                                    onPress={() => {
                                        changeModalVisibility(false);
                                    }}>
                                    <View
                                        style={{
                                            backgroundColor:
                                                Theme == 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4,
                                            borderRadius: 3,
                                            width: wp(51),
                                            alignItems: 'center',
                                            marginTop: hp(22),
                                            marginLeft: wp(4),
                                            paddingBottom: hp(1),
                                        }}>
                                        <ScrollView>{OptionList}</ScrollView>
                                    </View>
                                </TouchableOpacity>
                            </Modal>

                            {/* <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: hp(2), }}>
                                <TouchableOpacity
                                    onPress={() => {
                                        if (token) {
                                            // setModal_deposit(true)
                                            navigation.navigate('Transfer')
                                        } else {
                                            navigation.navigate('TokenNull')
                                        }
                                    }}
                                    activeOpacity={0.8}
                                    style={{
                                        paddingHorizontal: wp(5),
                                        paddingVertical: hp(1),
                                        borderRadius: 6,
                                        backgroundColor: Theme == 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4,
                                    }}
                                >
                                    <Text
                                        style={{
                                            fontSize: 13,
                                            color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                        }}>Deposit</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    onPress={() => {
                                        if (token) {
                                            // setModal_withdraw(true)
                                            navigation.navigate('Transfer')
                                        } else {
                                            navigation.navigate('TokenNull')
                                        }
                                    }}
                                    activeOpacity={0.8}
                                    style={{
                                        paddingHorizontal: wp(5),
                                        paddingVertical: hp(1),
                                        borderRadius: 6,
                                        backgroundColor: Theme == 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4,
                                    }}
                                >
                                    <Text
                                        style={{
                                            fontSize: 13,
                                            color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                        }}>Withdraw</Text>
                                </TouchableOpacity>
                            </View> */}

                        </View>

                        <View
                            style={{
                                flex: 0.8,
                                marginLeft: wp(2),
                            }}>
                            <TouchableOpacity
                                onPress={() => {
                                    if (token) {
                                        setTradingPreferencesModal(true);
                                    } else {
                                        navigation.navigate('TokenNull');
                                    }
                                }}
                                activeOpacity={0.8}
                                style={styles.tradingPrefTrigger}
                            >
                                <Image
                                    source={ImagePath.settings_card_icon}
                                    style={[
                                        styles.settings_card_icon,
                                        { tintColor: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack },
                                    ]}
                                />
                            </TouchableOpacity>
                            <View style={{ marginTop: hp(-1) }}>
                                <Text style={[
                                    styles.price,
                                    {
                                        fontSize: 11,
                                        color: Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                    },
                                ]}>Funding Rate / Countdown</Text>
                                <Text style={[
                                    styles.price,
                                    {
                                        fontSize: 12,
                                        color: Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray, marginTop: hp(0.3)
                                    },
                                ]}>{funding_rate ? Number((funding_rate) * 100).toFixed(4) + '%' : '--'} / {displayText}</Text>
                            </View>
                            {/* <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                                <Text style={[
                                    styles.price,
                                    {
                                        fontSize: 12,
                                        color: Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                    },
                                ]}>Countdown :</Text>
                                <Text style={[
                                    styles.price,
                                    {
                                        fontSize: 12,
                                        color: Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                    },
                                ]}>{displayText}</Text>
                            </View> */}
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: hp(0.8) }}>
                                <Text style={[
                                    styles.price,
                                    {
                                        fontSize: 12,
                                        color: Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                    },
                                ]}>Open Interest :</Text>
                                <Text style={[
                                    styles.price,
                                    {
                                        fontSize: 12,
                                        color: Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                    },
                                ]}>{open_interest}</Text>
                            </View>
                            <View style={{ flex: 0.5 }}>
                                {/* <Text
                                    style={[
                                        styles.price,
                                        {
                                            fontSize: 14,
                                            color: Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray, marginTop: hp(1.5)
                                        },
                                    ]}>
                                    Ask
                                </Text> */}

                                {socketLoaderOrder ? (
                                    <View style={{ marginTop: hp(0.5) }}>
                                        {socketloader?.map((item, index) => {
                                            return (
                                                <TouchableOpacity
                                                    key={index}
                                                    style={{
                                                        flexDirection: 'row',
                                                        justifyContent: 'space-between',
                                                        marginTop: hp(0.5),
                                                    }}>
                                                    <View style={{ flex: 1 }}>
                                                        <Text
                                                            style={[
                                                                styles.price,
                                                                { fontSize: 11, color: Theme === 'Dark' ? ColorPath.red : ColorPath.light_red },
                                                            ]}>
                                                            —
                                                        </Text>
                                                    </View>

                                                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                                                        <Text
                                                            style={[
                                                                styles.price,
                                                                {
                                                                    fontSize: 11,
                                                                    color:
                                                                        Theme == 'Dark'
                                                                            ? ColorPath.lightgray
                                                                            : ColorPath.gray,
                                                                },
                                                            ]}>
                                                            —
                                                        </Text>
                                                    </View>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>
                                ) : (
                                    <>
                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: hp(0.6) }}>
                                            <Text
                                                style={[
                                                    styles.price,
                                                    {
                                                        fontSize: 10,
                                                        color:
                                                            Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray2, marginTop: hp(0.5)
                                                    },
                                                ]}>
                                                Price (USDT)
                                            </Text>
                                            <Text
                                                style={[
                                                    styles.price,
                                                    {
                                                        fontSize: 10,
                                                        color:
                                                            Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray2,
                                                    },
                                                ]}>
                                                Amount ({WebSocketUrl === '' ? 'BTC' : currenciesdata?.base_coin})
                                            </Text>
                                        </View>
                                        <View style={{ marginTop: hp(0.8) }}>

                                            {/* {socketAsk?.length > 0 ? (
                                                socketAsk?.map((item, index) => {
                                                    const value = item[0];
                                                    const decimal = value.includes('.')
                                                        ? '.' +
                                                        value
                                                            .split('.')[1]
                                                            .substring(
                                                                0,
                                                                WebSocketUrl === ''
                                                                    ? price_decimal_btc
                                                                    : currenciesdata?.price_decimal
                                                            )
                                                        : WebSocketUrl === ''
                                                            ? price_decimal_btc
                                                            : currenciesdata?.price_decimal;

                                                    return (
                                                        <TouchableOpacity
                                                            onPress={() =>
                                                                handlePress(
                                                                    formatNumber(
                                                                        item[0],
                                                                        WebSocketUrl === '' ? 2 : price_decimal
                                                                    )
                                                                )
                                                            }
                                                            key={index}
                                                            style={{
                                                                position: 'relative',
                                                                width: '100%',
                                                                paddingHorizontal: wp(1),
                                                                overflow: 'hidden',
                                                            }}>
                                                            <View
                                                                style={{
                                                                    position: 'absolute',
                                                                    top: 0,
                                                                    right: 0,
                                                                    height: '100%',
                                                                    width:
                                                                        maxVolumeAsk > 0
                                                                            ? wp((item[1] / maxVolumeAsk) * 100)
                                                                            : 0,
                                                                    backgroundColor:
                                                                        Theme === 'Light' ? '#feecee' : Theme === 'Dark' ? ColorPath.red : ColorPath.light_red,
                                                                    opacity: Theme === 'Light' ? 0.4 : 0.05,
                                                                }}
                                                            />
                                                            <View
                                                                style={{
                                                                    flexDirection: 'row',
                                                                    alignItems: 'center',
                                                                    justifyContent: 'space-between',
                                                                    marginTop: hp(0.5),
                                                                }}>
                                                                <Text
                                                                    style={[
                                                                        styles.price,
                                                                        { fontSize: 11, color: Theme === 'Dark' ? ColorPath.red : ColorPath.light_red },
                                                                    ]}>
                                                                    {parseFloat(item[0]).toString().split('.')[0] + decimal}
                                                                </Text>

                                                                <Text
                                                                    style={[
                                                                        styles.price,
                                                                        {
                                                                            fontSize: 11,
                                                                            color:
                                                                                Theme == 'Dark'
                                                                                    ? ColorPath.lightgray
                                                                                    : ColorPath.gray,
                                                                        },
                                                                    ]}>
                                                                    {formatNumberBillions(item[1])}
                                                                </Text>
                                                            </View>
                                                        </TouchableOpacity>
                                                    );
                                                }) */}
                                            {socketAsk?.length > 0 ? (
                                                socketAsk.map((item, index) => {

                                                    const priceDecimal =
                                                        WebSocketUrl === '' ? price_decimal_btc : currenciesdata?.price_decimal;

                                                    const value = String(item[0]);

                                                    let intPart = value.split('.')[0];
                                                    let decimalPart = value.split('.')[1] || '';

                                                    decimalPart = decimalPart.padEnd(priceDecimal, '0').substring(0, priceDecimal);

                                                    const finalPrice = intPart + '.' + decimalPart;

                                                    return (
                                                        <TouchableOpacity
                                                            key={index}
                                                            onPress={() =>
                                                                handlePress(
                                                                    formatNumber(
                                                                        item[0],
                                                                        WebSocketUrl === '' ? 2 : price_decimal
                                                                    )
                                                                )
                                                            }
                                                            style={{
                                                                position: 'relative',
                                                                width: '100%',
                                                                paddingHorizontal: wp(1),
                                                                overflow: 'hidden',
                                                            }}
                                                        >
                                                            <View
                                                                style={{
                                                                    position: 'absolute',
                                                                    top: 0,
                                                                    right: 0,
                                                                    height: '100%',
                                                                    width:
                                                                        maxVolumeAsk > 0
                                                                            ? wp((item[1] / maxVolumeAsk) * 100)
                                                                            : 0,
                                                                    backgroundColor:
                                                                        Theme === 'Light'
                                                                            ? '#feecee'
                                                                            : Theme === 'Dark'
                                                                                ? ColorPath.red
                                                                                : ColorPath.light_red,
                                                                    opacity: Theme === 'Light' ? 0.4 : 0.2,
                                                                }}
                                                            />

                                                            <View
                                                                style={{
                                                                    flexDirection: 'row',
                                                                    alignItems: 'center',
                                                                    justifyContent: 'space-between',
                                                                    marginTop: hp(0.5),
                                                                }}
                                                            >
                                                                <Text
                                                                    style={[
                                                                        styles.price,
                                                                        { fontSize: 11, color: Theme === 'Dark' ? ColorPath.red : ColorPath.light_red },
                                                                    ]}
                                                                >
                                                                    {finalPrice}
                                                                </Text>

                                                                <Text
                                                                    style={[
                                                                        styles.price,
                                                                        {
                                                                            fontSize: 11,
                                                                            color: Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                                        },
                                                                    ]}
                                                                >
                                                                    {formatNumberBillions(item[1])}
                                                                </Text>
                                                            </View>
                                                        </TouchableOpacity>
                                                    );
                                                })
                                            ) : (
                                                [...Array(10)].map((_, index) => (
                                                    <TouchableOpacity
                                                        key={index}
                                                        style={{
                                                            flexDirection: 'row',
                                                            justifyContent: 'space-between',
                                                            marginTop: hp(0.5),
                                                        }}>
                                                        <View style={{ flex: 1 }}>
                                                            <Text
                                                                style={[
                                                                    styles.price,
                                                                    { fontSize: 11, color: Theme === 'Dark' ? ColorPath.red : ColorPath.light_red },
                                                                ]}>
                                                                —
                                                            </Text>
                                                        </View>
                                                        <View style={{ flex: 1, alignItems: 'flex-end' }}>
                                                            <Text
                                                                style={[
                                                                    styles.price,
                                                                    {
                                                                        fontSize: 11,
                                                                        color:
                                                                            Theme == 'Dark'
                                                                                ? ColorPath.lightgray
                                                                                : ColorPath.gray,
                                                                    },
                                                                ]}>
                                                                —
                                                            </Text>
                                                        </View>
                                                    </TouchableOpacity>
                                                ))
                                            )}
                                        </View>
                                    </>
                                )}
                            </View>

                            <TouchableOpacity
                                onPress={() => {
                                    handlePressprice();
                                }}
                                style={{
                                    alignItems: 'center',
                                    flex: 0.2,
                                }}>
                                {tickerLoader ? (
                                    <Text
                                        style={{
                                            color:
                                                Theme === 'Dark' ? ColorPath.lightgray4 : ColorPath.gray,
                                            fontSize: 14,
                                            fontFamily: FontPath.Poppins_Medium,
                                        }}>
                                        —
                                    </Text>
                                ) : (
                                    <Text
                                        style={{
                                            color: priceColor,
                                            fontSize: 14,
                                            fontFamily: FontPath.Poppins_Medium,
                                        }}>
                                        {/* {parseFloat(lastPrice).toLocaleString('USDT')} */}
                                        {displayPrice}
                                    </Text>
                                )}
                                {tickerLoader ? (
                                    <Text
                                        style={{
                                            color:
                                                Theme === 'Dark' ? ColorPath.lightgray4 : ColorPath.gray,
                                            fontSize: 11,
                                            fontFamily: FontPath.Poppins_Medium,
                                        }}>
                                        —
                                    </Text>
                                ) : (
                                    <Text
                                        style={{
                                            color:
                                                Theme === 'Dark' ? ColorPath.lightgray4 : ColorPath.gray,
                                            fontSize: 11,
                                            fontFamily: FontPath.Poppins_Medium,
                                        }}>
                                        ~$
                                        {/* {parseFloat(lastPrice).toLocaleString('USDT')} */}
                                        {markPrice}
                                    </Text>
                                )}
                            </TouchableOpacity>
                            <View style={{ flex: 4 }}>
                                {/* <Text
                                    style={[
                                        styles.price,
                                        {
                                            fontSize: 14,
                                            color: Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                        },
                                    ]}>
                                    Bid
                                </Text> */}

                                {socketLoaderOrder ? (
                                    <View style={{ marginTop: hp(0.5) }}>
                                        {socketloader?.map((item, index) => {
                                            return (
                                                <TouchableOpacity
                                                    key={index}
                                                    style={{
                                                        flexDirection: 'row',
                                                        justifyContent: 'space-between',
                                                        marginTop: hp(0.5),
                                                    }}>
                                                    <View style={{ flex: 1 }}>
                                                        <Text
                                                            style={[
                                                                styles.price,
                                                                { fontSize: 11, color: Theme === 'Dark' ? ColorPath.green : ColorPath.light_green },
                                                            ]}>
                                                            —
                                                        </Text>
                                                    </View>

                                                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                                                        <Text
                                                            style={[
                                                                styles.price,
                                                                {
                                                                    fontSize: 11,
                                                                    color:
                                                                        Theme == 'Dark'
                                                                            ? ColorPath.lightgray
                                                                            : ColorPath.gray,
                                                                },
                                                            ]}>
                                                            —
                                                        </Text>
                                                    </View>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>
                                ) : (
                                    <View style={{ marginTop: hp(0.5) }}>
                                        {socketBid?.length > 0 ? (
                                            socketBid?.map((item, index) => {
                                                const priceDecimal =
                                                    WebSocketUrl === '' ? price_decimal_btc : currenciesdata?.price_decimal;

                                                const value = String(item[0]);

                                                let intPart = value.split('.')[0];
                                                let decimalPart = value.split('.')[1] || '';

                                                decimalPart = decimalPart.padEnd(priceDecimal, '0').substring(0, priceDecimal);

                                                const finalPrice = intPart + '.' + decimalPart;

                                                return (
                                                    <TouchableOpacity
                                                        onPress={() =>
                                                            handlePress(
                                                                formatNumber(
                                                                    item[0],
                                                                    WebSocketUrl === '' ? 2 : price_decimal
                                                                )
                                                            )
                                                        }
                                                        key={index}
                                                        style={{
                                                            position: 'relative',
                                                            width: '100%',
                                                            paddingHorizontal: wp(1),
                                                            overflow: 'hidden',
                                                        }}>
                                                        <View
                                                            style={{
                                                                position: 'absolute',
                                                                top: 0,
                                                                right: 0,
                                                                height: '100%',
                                                                width:
                                                                    maxVolumeBid > 0
                                                                        ? wp((item[1] / maxVolumeBid) * 100)
                                                                        : 0,
                                                                backgroundColor:
                                                                    Theme === 'Light' ? '#e7f5ef' : Theme === 'Dark' ? ColorPath.green : ColorPath.light_green,
                                                                opacity: Theme === 'Light' ? 0.4 : 0.2,
                                                            }}
                                                        />
                                                        <View
                                                            style={{
                                                                flexDirection: 'row',
                                                                alignItems: 'center',
                                                                justifyContent: 'space-between',
                                                                marginTop: hp(0.5),
                                                            }}>
                                                            <Text
                                                                style={[
                                                                    styles.price,
                                                                    { fontSize: 11, color: Theme === 'Dark' ? ColorPath.green : ColorPath.light_green },
                                                                ]}>
                                                                {finalPrice}
                                                            </Text>

                                                            <Text
                                                                style={[
                                                                    styles.price,
                                                                    {
                                                                        fontSize: 11,
                                                                        color:
                                                                            Theme == 'Dark'
                                                                                ? ColorPath.lightgray
                                                                                : ColorPath.gray,
                                                                    },
                                                                ]}>
                                                                {formatNumberBillions(item[1])}
                                                            </Text>
                                                        </View>
                                                    </TouchableOpacity>
                                                );
                                            })
                                        ) : (
                                            [...Array(10)].map((_, index) => (
                                                <TouchableOpacity
                                                    key={index}
                                                    style={{
                                                        flexDirection: 'row',
                                                        justifyContent: 'space-between',
                                                        marginTop: hp(0.5),
                                                    }}>
                                                    <View style={{ flex: 1 }}>
                                                        <Text
                                                            style={[
                                                                styles.price,
                                                                { fontSize: 11, color: Theme === 'Dark' ? ColorPath.green : ColorPath.light_green },
                                                            ]}>
                                                            —
                                                        </Text>
                                                    </View>
                                                    <View style={{ flex: 1, alignItems: 'flex-end' }}>
                                                        <Text
                                                            style={[
                                                                styles.price,
                                                                {
                                                                    fontSize: 11,
                                                                    color:
                                                                        Theme == 'Dark'
                                                                            ? ColorPath.lightgray
                                                                            : ColorPath.gray,
                                                                },
                                                            ]}>
                                                            —
                                                        </Text>
                                                    </View>
                                                </TouchableOpacity>
                                            ))
                                        )}
                                    </View>
                                )}
                            </View>

                        </View>
                    </View>

                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            borderTopWidth: 1,
                            borderBottomWidth: 1,
                            borderTopColor: Theme === 'Dark' ? ColorPath.borderDark : ColorPath.borderLight,
                            borderBottomColor: Theme === 'Dark' ? ColorPath.borderDark : ColorPath.borderLight,
                            marginTop: hp(2),
                            marginHorizontal: -wp(4),
                            paddingHorizontal: wp(4),
                        }}>
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={{ paddingHorizontal: wp(1) }}
                        >
                            <TouchableOpacity
                                activeOpacity={0.8}
                                style={{
                                    // paddingHorizontal: wp(3),
                                    paddingVertical: hp(1.2),
                                    marginRight: wp(1),
                                }}
                                onPress={() => {
                                    setOrderSelect(1);
                                    Get_Positions(token);
                                    if (!clickedPosition) {
                                        setClickedPosition(true);
                                        setClickedOpenOrder(false);
                                    }
                                }}
                                disabled={clickedPosition}>
                                <Text
                                    style={{
                                        color: orderSelect === 1
                                            ? (Theme === 'Dark' ? ColorPath.white : ColorPath.darkblack)
                                            : Theme === 'Dark' ? ColorPath.textMutedDark : ColorPath.textMutedLight,
                                        fontFamily: FontPath.Poppins_Medium,
                                        fontWeight: '600',
                                        fontSize: 13,
                                    }}>
                                    Positions {position?.length > 0 ? `(${position.length})` : ''}
                                </Text>
                                {orderSelect === 1 && (
                                    <View
                                        style={{
                                            height: 2.5,
                                            width: '100%',
                                            backgroundColor: ColorPath.lightgreen,
                                            borderRadius: 10,
                                            alignSelf: 'center',
                                            position: 'absolute',
                                            bottom: 0,
                                        }}
                                    />
                                )}
                            </TouchableOpacity>

                            <TouchableOpacity
                                activeOpacity={0.8}
                                style={{
                                    paddingHorizontal: wp(3),
                                    paddingVertical: hp(1.2),
                                }}
                                onPress={() => {
                                    onclickOpenOrder(token);
                                    if (!clickedOpenOrder) {
                                        setClickedOpenOrder(true);
                                        setClickedPosition(false);
                                    }
                                }}
                                disabled={clickedOpenOrder}>
                                <Text
                                    style={{
                                        color: orderSelect === 2
                                            ? (Theme === 'Dark' ? ColorPath.white : ColorPath.darkblack)
                                            : Theme === 'Dark' ? ColorPath.textMutedDark : ColorPath.textMutedLight,
                                        fontFamily: FontPath.Poppins_Medium,
                                        fontWeight: '600',
                                        fontSize: 13,
                                        marginLeft: wp(3)
                                    }}>
                                    Open Orders {openOrderData?.length > 0 ? `(${openOrderData.length})` : ''}
                                </Text>
                                {orderSelect === 2 && (
                                    <View
                                        style={{
                                            height: 2.5,
                                            width: '80%',
                                            backgroundColor: ColorPath.lightgreen,
                                            borderRadius: 10,
                                            alignSelf: 'center',
                                            position: 'absolute',
                                            bottom: 0,
                                            marginLeft: wp(3)
                                        }}
                                    />
                                )}
                            </TouchableOpacity>
                        </ScrollView>

                        <View style={{ flexDirection: 'row', gap: 6, paddingRight: wp(1) }}>
                            <TouchableOpacity onPress={() => {
                                if (token) {
                                    navigation.navigate(
                                        'FuturesHistory',
                                        {
                                            symbol:
                                                WebSocketUrl ===
                                                    '' ? symbolBTC
                                                    : currenciesdata?.symbol
                                        })
                                }
                                else { navigation.navigate('TokenNull') }
                            }}
                                activeOpacity={0.8}
                                style={{ width: wp(7), height: hp(4), alignItems: 'center', justifyContent: 'center' }}
                            >
                                <Image
                                    source={
                                        Theme == 'Dark' ? ImagePath.clockicon : ImagePath.watchicon
                                    }
                                    style={[
                                        styles.arrowicon,
                                        {
                                            tintColor:
                                                Theme === 'Dark' ? ColorPath.textMutedDark : ColorPath.textMutedLight,
                                        },
                                    ]}
                                />
                            </TouchableOpacity>
                        </View>
                    </View>
                    <View>{orderSelect == 1 ? Positions() : OpenOrder()}</View>
                </ScrollView>
                {/* )} */}
            </View>

            <Modal visible={modalVisibleCross} animationType="slide" transparent>
                <View style={styles.modalContainer}>
                    <View
                        style={[
                            styles.modalContent,
                            { backgroundColor: Theme === 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4 },
                        ]}
                    >
                        <View style={{ marginBottom: hp(2) }}>
                            <Text
                                style={[
                                    styles.titleMargin,
                                    { color: Theme === 'Dark' ? ColorPath.lightgray4 : ColorPath.gray },
                                ]}
                            >
                                Margin Mode
                            </Text>

                            <TouchableOpacity
                                onPress={() => {
                                    setCrossMargin(true);
                                    // setIsolatedMargin(false);
                                    setMargin_mode('REGULAR_MARGIN');
                                    setModalVisibleCross(false);
                                    Margin_mode_api('REGULAR_MARGIN');
                                }}
                                style={[
                                    styles.optionContainer,
                                    {
                                        borderColor: crossMargin
                                            ? ColorPath.lightgreen
                                            : Theme === 'Dark'
                                                ? ColorPath.lightgray4
                                                : ColorPath.gray,
                                    },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.optionTitle,
                                        { color: Theme === 'Dark' ? ColorPath.lightgray4 : ColorPath.gray },
                                    ]}
                                >
                                    Cross
                                </Text>
                                <Text
                                    style={[
                                        styles.optionDescription,
                                        { color: Theme === 'Dark' ? ColorPath.lightgray4 : ColorPath.gray2 },
                                    ]}
                                >
                                    All cross positions under the same margin asset share the same asset cross margin balance.
                                    In the event of liquidation, your asset’s full margin balance along with any remaining open
                                    positions under the asset may be forfeited.
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => {
                                    // setIsolatedMargin(true);
                                    setCrossMargin(false);
                                    setMargin_mode('ISOLATED_MARGIN');
                                    setModalVisibleCross(false);
                                    Margin_mode_api('ISOLATED_MARGIN');
                                }}
                                style={[
                                    styles.optionContainer,
                                    {
                                        borderColor: !crossMargin
                                            ? ColorPath.lightgreen
                                            : Theme === 'Dark'
                                                ? ColorPath.lightgray4
                                                : ColorPath.gray,
                                    },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.optionTitle,
                                        { color: Theme === 'Dark' ? ColorPath.lightgray4 : ColorPath.gray },
                                    ]}
                                >
                                    Isolated
                                </Text>
                                <Text
                                    style={[
                                        styles.optionDescription,
                                        { color: Theme === 'Dark' ? ColorPath.lightgray4 : ColorPath.gray2 },
                                    ]}
                                >
                                    The margin assigned to a position is restricted to a certain amount. If the margin falls
                                    below the maintenance margin level, the position is liquidated. You can add and remove margin
                                    at will under this mode.
                                </Text>
                            </TouchableOpacity>

                            <Text style={styles.note}>
                                * Switching of margin modes only applies to the selected contract.
                            </Text>

                            <TouchableOpacity
                                style={[styles.closeButton, { backgroundColor: ColorPath.lightgreen }]}
                                onPress={() => setModalVisibleCross(false)}
                            >
                                <Text style={[styles.closeText, { color: ColorPath.darkblack }]}>Close</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* <Modal visible={modalVisible_2x} animationType="slide" transparent>
                <GestureHandlerRootView style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center' }}>
                    <View style={{ width: '90%', backgroundColor: '#111', borderRadius: 12, padding: 20 }}>
                        <Text style={{ color: '#fff', fontSize: 16, marginBottom: 10 }}>Adjust Leverage</Text>
                        <Animated.View style={[{ alignSelf: 'center', marginVertical: 10 }, animatedThumbStyle]}>
                            <TextInput
                                value={leverage.toString()}
                                keyboardType="numeric"
                                style={{ color: '#fff', fontSize: 24, textAlign: 'center', borderBottomWidth: 1, borderBottomColor: ColorPath.lightgreen, width: 80 }}
                                onChangeText={(text) => {
                                    const val = parseInt(text) || '';
                                    if (val <= WebSocketUrl === '' ? maxLeverage : currenciesdata?.max_leverage) {
                                        setLeverage(val);
                                        sliderValue.value = val;
                                    }
                                }}
                                onEndEditing={() => {
                                    if (leverage > WebSocketUrl === '' ? maxLeverage : currenciesdata?.max_leverage) {
                                        setLeverage(WebSocketUrl === '' ? maxLeverage : currenciesdata?.max_leverage);
                                        sliderValue.value = WebSocketUrl === '' ? maxLeverage : currenciesdata?.max_leverage;
                                    }
                                }}
                            />
                        </Animated.View>

                        <Slider
                            style={{ width: '100%', height: 40 }}
                            minimumValue={1}
                            maximumValue={WebSocketUrl === '' ? maxLeverage : currenciesdata?.max_leverage}
                            step={1}
                            value={Leverage_value}
                            minimumTrackTintColor={ColorPath.lightgreen}
                            maximumTrackTintColor="#555"
                            thumbTintColor={ColorPath.lightgreen}
                            onValueChange={(value) => {
                                setLeverage(value);
                                sliderValue.value = value;
                            }}
                        />
                      
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginVertical: 10 }}>
                            {presets.map((value) => (
                                <TouchableOpacity key={value} onPress={() => handlePresetPress(value)} style={{ padding: 8, borderRadius: 6, backgroundColor: leverage === value ? ColorPath.lightgreen : '#333' }}>
                                    <Text style={{ color: '#fff' }}>{value}x</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: 10 }}>
                            <TouchableOpacity onPress={() => {
                                ConfirmLeverage()
                            }} style={{ backgroundColor: ColorPath.lightgreen, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                                <Text style={{
                                    color: '#000', fontFamily: FontPath.Poppins_Medium,
                                }}>Confirm</Text>
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => { setModalVisible_2x(false), Get_Leverage(token); }} style={{ backgroundColor: '#333', padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                                <Text style={{ color: '#fff' }}>Cancel</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </GestureHandlerRootView>
            </Modal> */}

            <Modal visible={modalVisible_2x} animationType="slide" transparent>
                <GestureHandlerRootView style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center' }}>
                    <View style={{ width: '90%', backgroundColor: '#1c1c1e', borderRadius: 12, padding: 20, }}>
                        <Text style={{ color: '#fff', fontSize: 16, marginBottom: 10, textAlign: 'center', fontFamily: FontPath.Poppins_Medium }}>Adjust Leverage</Text>
                        <Animated.View style={[{ alignSelf: 'center', marginVertical: 10 }, animatedThumbStyle]}>
                        </Animated.View>

                        {/* <TextInput
                                value={String(leverage)}
                                keyboardType="numeric"
                                style={{ color: '#fff', fontSize: 24, textAlign: 'center', borderBottomWidth: 1, borderBottomColor: ColorPath.lightgreen, width: 80 }}
                                onChangeText={(text) => {
                                    const val = parseInt(text) || '';
                                    if (val <= WebSocketUrl === '' ? maxLeverage : currenciesdata?.max_leverage) {
                                        setLeverage(val);
                                        sliderValue.value = val;
                                    }
                                }}
                                onEndEditing={() => {
                                    if (leverage > WebSocketUrl === '' ? maxLeverage : currenciesdata?.max_leverage) {
                                        setLeverage(WebSocketUrl === '' ? maxLeverage : currenciesdata?.max_leverage);
                                        sliderValue.value = WebSocketUrl === '' ? maxLeverage : currenciesdata?.max_leverage;
                                    }
                                }}
                            /> */}

                        {/* <TextInput
                                value={String(leverage)}
                                keyboardType="numeric"
                                style={{
                                    color: '#fff',
                                    fontSize: 24,
                                    textAlign: 'center',
                                    borderBottomWidth: 1,
                                    borderBottomColor: ColorPath.lightgreen,
                                    width: 80,
                                }}
                                onChangeText={(text) => {
                                    const val = parseInt(text) || '';
                                    const maxLev = WebSocketUrl === '' ? maxLeverage : currenciesdata?.max_leverage;

                                    if (val === '' || val <= maxLev) {
                                        setLeverage(val);
                                        sliderValue.value = val;
                                    }
                                }}
                                onEndEditing={() => {
                                    const maxLev = WebSocketUrl === '' ? maxLeverage : currenciesdata?.max_leverage;

                                    if (leverage > maxLev) {
                                        setLeverage(maxLev);
                                        sliderValue.value = maxLev;
                                    }
                                }}
                 <View
    style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
    }}
>

    {/* MINUS BUTTON */}
                        {margin_mode === 'ISOLATED_MARGIN' && positionModeType === 'Hedge' ? (<>
                            <Text style={{
                                fontSize: 14, color: Theme === 'Dark' ? ColorPath.lightgray4 : ColorPath.gray,
                                marginBottom: hp(1.3), fontFamily: FontPath.Poppins_Medium, marginTop: hp(1), marginLeft: wp(4)
                            }}>Leverage Long</Text>
                            <View
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                            >

                                <TouchableOpacity
                                    onPress={() => {
                                        if (leverageLong > 1) {
                                            const newVal = Number(leverageLong) - 1;
                                            setLeverageLong(newVal);
                                            sliderValueLong.value = newVal;
                                        }
                                    }}
                                    style={{
                                        width: wp(15),
                                        height: hp(5),
                                        backgroundColor: '#333',
                                        borderRadius: 0,
                                        borderWidth: 1,
                                        borderColor: '#2D2D2D',
                                        borderTopLeftRadius: 8,
                                        borderBottomLeftRadius: 8,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                    }}
                                >
                                    <Text style={{ color: '#fff', fontSize: 22 }}>–</Text>
                                </TouchableOpacity>

                                <TextInput
                                    value={String(leverageLong)}
                                    returnKeyType="done"
                                    keyboardType="numeric"
                                    style={{
                                        width: wp(45),
                                        height: hp(5),
                                        backgroundColor: '#333',
                                        textAlign: 'center',
                                        color: '#fff',
                                        fontSize: 18,
                                        borderWidth: 1,
                                        borderColor: '#2D2D2D',
                                    }}
                                    onChangeText={(text) => {
                                        const regex = /^\d*\.?\d{0,2}$/;
                                        if (!regex.test(text)) return;
                                        const val = text === '' ? '' : parseFloat(text);
                                        if (val === '' || val <= maxLev) {
                                            setLeverageLong(text);
                                            sliderValueLong.value = val || 0;
                                        }
                                    }}
                                    onEndEditing={() => {
                                        if (leverageLong > maxLev) {
                                            setLeverageLong(maxLev);
                                            sliderValueLong.value = maxLev;
                                        }
                                    }}
                                />

                                <TouchableOpacity
                                    onPress={() => {
                                        if (Number(leverageLong) < maxLev) {
                                            const newVal = Number(leverageLong) + 1;
                                            setLeverageLong(newVal);
                                            sliderValueLong.value = newVal;
                                        }
                                    }}
                                    style={{
                                        width: wp(15),
                                        height: hp(5),
                                        backgroundColor: '#333',
                                        borderWidth: 1,
                                        borderColor: '#2D2D2D',
                                        borderTopRightRadius: 8,
                                        borderBottomRightRadius: 8,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                    }}
                                >
                                    <Text style={{ color: '#fff', fontSize: 22 }}>+</Text>
                                </TouchableOpacity>
                            </View>

                            <Text style={{ fontSize: 14, color: "#aaa", textAlign: "center", marginBottom: 20, fontFamily: FontPath.Poppins_Medium, marginTop: hp(1) }}>
                                Higher leverage increases risk and reward.
                            </Text>

                            <View style={{ width: "100%", height: 40, justifyContent: "center" }}>
                                <LinearGradient
                                    colors={["#5DC980", "#D78232", "#C82E33"]}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 0 }}
                                    style={{
                                        position: "absolute",
                                        left: 5,
                                        right: 5,
                                        height: 6,
                                        borderRadius: 3,
                                    }}
                                />

                                <Slider
                                    style={{ width: "100%", height: 40 }}
                                    minimumValue={1}
                                    maximumValue={maxLev} step={1}
                                    value={Leverage_value_Long}
                                    minimumTrackTintColor='transparent'
                                    maximumTrackTintColor="transparent"
                                    thumbTintColor={ColorPath.lightgreen}
                                    onSlidingComplete={(value) => {
                                        setLeverageLong(value);
                                        sliderValueLong.value = value;
                                    }} />
                            </View>
                            <View style={{ flexDirection: "row", justifyContent: "space-between", }}>
                                {presets.map((value) => (
                                    <TouchableOpacity
                                        key={value}
                                        onPress={() => { setLeverageLong(value); sliderValueLong.value = value; }}
                                        style={{
                                            paddingVertical: 6,
                                            paddingHorizontal: 12,
                                            borderRadius: 6,
                                        }}
                                    >
                                        <Text style={{ color: "#fff", fontSize: 14, }}>{value}x</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                            <Text style={{
                                fontSize: 14, color: Theme === 'Dark' ? ColorPath.lightgray4 : ColorPath.gray,
                                marginBottom: hp(1.3), fontFamily: FontPath.Poppins_Medium, marginTop: hp(3), marginLeft: wp(4),
                            }}>Leverage Short</Text>
                            <View
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                            >

                                <TouchableOpacity
                                    onPress={() => {
                                        if (leverageShort > 1) {
                                            const newVal = Number(leverageShort) - 1;
                                            setLeverageShort(newVal);
                                            sliderValueShort.value = newVal;
                                        }
                                    }}
                                    style={{
                                        width: wp(15),
                                        height: hp(5),
                                        backgroundColor: '#333',
                                        borderRadius: 0,
                                        borderWidth: 1,
                                        borderColor: '#2D2D2D',
                                        borderTopLeftRadius: 8,
                                        borderBottomLeftRadius: 8,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                    }}
                                >
                                    <Text style={{ color: '#fff', fontSize: 22 }}>–</Text>
                                </TouchableOpacity>

                                <TextInput
                                    value={String(leverageShort)}
                                    returnKeyType="done"
                                    keyboardType="numeric"
                                    style={{
                                        width: wp(45),
                                        height: hp(5),
                                        backgroundColor: '#333',
                                        textAlign: 'center',
                                        color: '#fff',
                                        fontSize: 18,
                                        borderWidth: 1,
                                        borderColor: '#2D2D2D',
                                    }}
                                    onChangeText={(text) => {
                                        const regex = /^\d*\.?\d{0,2}$/;
                                        if (!regex.test(text)) return;
                                        const val = text === '' ? '' : parseFloat(text);
                                        if (val === '' || val <= maxLev) {
                                            setLeverageShort(text);
                                            sliderValueShort.value = val || 0;
                                        }
                                    }}
                                    onEndEditing={() => {
                                        if (leverageShort > maxLev) {
                                            setLeverageShort(maxLev);
                                            sliderValueShort.value = maxLev;
                                        }
                                    }}
                                />

                                <TouchableOpacity
                                    onPress={() => {
                                        if (Number(leverageShort) < maxLev) {
                                            const newVal = Number(leverageShort) + 1;
                                            setLeverageShort(newVal);
                                            sliderValueShort.value = newVal;
                                        }
                                    }}
                                    style={{
                                        width: wp(15),
                                        height: hp(5),
                                        backgroundColor: '#333',
                                        borderWidth: 1,
                                        borderColor: '#2D2D2D',
                                        borderTopRightRadius: 8,
                                        borderBottomRightRadius: 8,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                    }}
                                >
                                    <Text style={{ color: '#fff', fontSize: 22 }}>+</Text>
                                </TouchableOpacity>
                            </View>

                            <Text style={{ fontSize: 14, color: "#aaa", textAlign: "center", marginBottom: 20, fontFamily: FontPath.Poppins_Medium, marginTop: hp(1) }}>
                                Higher leverage increases risk and reward.
                            </Text>

                            <View style={{ width: "100%", height: 40, justifyContent: "center" }}>
                                <LinearGradient
                                    colors={["#5DC980", "#D78232", "#C82E33"]}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 0 }}
                                    style={{
                                        position: "absolute",
                                        left: 5,
                                        right: 5,
                                        height: 6,
                                        borderRadius: 3,
                                    }}
                                />

                                <Slider
                                    style={{ width: "100%", height: 40 }}
                                    minimumValue={1}
                                    maximumValue={maxLev} step={1}
                                    value={Leverage_value_Short}
                                    minimumTrackTintColor='transparent'
                                    maximumTrackTintColor="transparent"
                                    thumbTintColor={ColorPath.lightgreen}
                                    onSlidingComplete={(value) => {
                                        setLeverageShort(value);
                                        sliderValueShort.value = value;
                                    }} />
                            </View>
                            <View style={{ flexDirection: "row", justifyContent: "space-between", }}>
                                {presets.map((value) => (
                                    <TouchableOpacity
                                        key={value}
                                        onPress={() => { setLeverageShort(value); sliderValueShort.value = value; }}
                                        style={{
                                            paddingVertical: 6,
                                            paddingHorizontal: 12,
                                            borderRadius: 6,
                                        }}
                                    >
                                        <Text style={{ color: "#fff", fontSize: 14, }}>{value}x</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </>
                        ) : (
                            <>

                                <View
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                    }}
                                >

                                    <TouchableOpacity
                                        onPress={() => {
                                            const maxLev = WebSocketUrl === '' ? maxLeverage : currenciesdata?.max_leverage;
                                            if (leverage > 1) {
                                                setLeverage(leverage - 1);
                                                sliderValue.value = leverage - 1;
                                            }
                                        }}
                                        style={{
                                            width: wp(15),
                                            height: hp(5),
                                            backgroundColor: '#333',
                                            borderRadius: 0,
                                            borderWidth: 1,
                                            borderColor: '#2D2D2D',
                                            borderTopLeftRadius: 8,
                                            borderBottomLeftRadius: 8,
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                        }}
                                    >
                                        <Text style={{ color: '#fff', fontSize: 22 }}>–</Text>
                                    </TouchableOpacity>

                                    <TextInput
                                        value={String(leverage)}
                                        keyboardType="numeric"
                                        returnKeyType="done"
                                        style={{
                                            width: wp(45),
                                            height: hp(5),
                                            backgroundColor: '#333',
                                            textAlign: 'center',
                                            color: '#fff',
                                            fontSize: 18,
                                            borderWidth: 1,
                                            borderColor: '#2D2D2D',

                                        }}
                                        // onChangeText={(text) => {
                                        //     const val = parseInt(text) || '';
                                        //     const maxLev = WebSocketUrl === '' ? maxLeverage : currenciesdata?.max_leverage;
                                        //     if (val === '' || val <= maxLev) {
                                        //         setLeverage(val);
                                        //         sliderValue.value = val;
                                        //     }
                                        // }}
                                        onChangeText={(text) => {
                                            const regex = /^\d*\.?\d{0,2}$/;
                                            if (!regex.test(text)) return;
                                            const val = text === '' ? '' : parseFloat(text);
                                            const maxLev = WebSocketUrl === '' ? maxLeverage : currenciesdata?.max_leverage;
                                            if (val === '' || val <= maxLev) {
                                                setLeverage(text);
                                                sliderValue.value = val || 0;
                                            }
                                        }}

                                        onEndEditing={() => {
                                            const maxLev = WebSocketUrl === '' ? maxLeverage : currenciesdata?.max_leverage;
                                            if (leverage > maxLev) {
                                                setLeverage(maxLev);
                                                sliderValue.value = maxLev;
                                            }
                                        }}
                                    />

                                    <TouchableOpacity
                                        onPress={() => {
                                            const maxLev = WebSocketUrl === '' ? maxLeverage : currenciesdata?.max_leverage;
                                            if (leverage < maxLev) {
                                                setLeverage(leverage + 1);
                                                sliderValue.value = leverage + 1;
                                            }
                                        }}
                                        style={{
                                            width: wp(15),
                                            height: hp(5),
                                            backgroundColor: '#333',
                                            borderWidth: 1,
                                            borderColor: '#2D2D2D',
                                            borderTopRightRadius: 8,
                                            borderBottomRightRadius: 8,
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                        }}
                                    >
                                        <Text style={{ color: '#fff', fontSize: 22 }}>+</Text>
                                    </TouchableOpacity>
                                </View>

                                {/* <Text style={{ fontSize: 36, fontWeight: "700", color: "#fff", textAlign: "center", marginVertical: 10 }}>
                            {leverage}x
                        </Text> */}

                                <Text style={{ fontSize: 14, color: "#aaa", textAlign: "center", marginBottom: 20, fontFamily: FontPath.Poppins_Medium, marginTop: hp(1) }}>
                                    Higher leverage increases risk and reward.
                                </Text>

                                <View style={{ width: "100%", height: 40, justifyContent: "center" }}>
                                    <LinearGradient
                                        colors={["#5DC980", "#D78232", "#C82E33"]}
                                        start={{ x: 0, y: 0 }}
                                        end={{ x: 1, y: 0 }}
                                        style={{
                                            position: "absolute",
                                            left: 5,
                                            right: 5,
                                            height: 6,
                                            borderRadius: 3,
                                        }}
                                    />

                                    <Slider
                                        style={{ width: "100%", height: 40 }}
                                        minimumValue={1}
                                        maximumValue={Number(
                                            WebSocketUrl === ''
                                                ? maxLeverage
                                                : currenciesdata?.max_leverage
                                        )} step={1}
                                        value={Leverage_value}
                                        minimumTrackTintColor='transparent'
                                        maximumTrackTintColor="transparent"
                                        thumbTintColor={ColorPath.lightgreen}
                                        onSlidingComplete={(value) => {
                                            setLeverage(value);
                                            sliderValue.value = value;
                                        }} />
                                </View>
                                <View style={{ flexDirection: "row", justifyContent: "space-between", }}>
                                    {presets.map((value) => (
                                        <TouchableOpacity
                                            key={value}
                                            onPress={() => handlePresetPress(value)}
                                            style={{
                                                paddingVertical: 6,
                                                paddingHorizontal: 12,
                                                borderRadius: 6,
                                                // backgroundColor: leverage === value ? "lightgreen" : "#333",
                                            }}
                                        >
                                            <Text style={{ color: "#fff", fontSize: 14, }}>{value}x</Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </>
                        )}
                        <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: hp(2.5), }}>
                            <TouchableOpacity
                                onPress={() => {
                                    Keyboard.dismiss();
                                    ConfirmLeverage()
                                }}
                                style={{
                                    backgroundColor: ColorPath.lightgreen,
                                    padding: 12,
                                    borderRadius: 8,
                                    width: '45%',
                                    alignItems: 'center',
                                }}
                            >
                                <Text style={{ color: '#000', fontFamily: FontPath.Poppins_Medium }}>
                                    Confirm
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity onPress={() => { Keyboard.dismiss(); setModalVisible_2x(false); Get_Leverage(token); }} style={{ backgroundColor: '#333', padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                                <Text style={{ color: '#fff' }}>Cancel</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </GestureHandlerRootView>
            </Modal >
            <SafeAreaView style={{ backgroundColor: Theme == 'Dark' ? ColorPath.blue : ColorPath.white }}>
                <View style={{ flex: 1, paddingHorizontal: wp(4), paddingVertical: hp(1) }}>
                    <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                        <Modal
                            animationType="slide"
                            transparent={true}
                            visible={modal_TP}
                            onRequestClose={() => {
                                setModal_TP(!modal_TP);
                            }}>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                style={{ flex: 1, opacity: 0.5, backgroundColor: 'black' }}
                                onPress={() => {
                                    setModal_TP(!modal_TP);

                                }}></TouchableOpacity>
                            {toast !== "" && (
                                <View style={{
                                    backgroundColor: ColorPath.lightgreen, top: hp(7.5),
                                    position: "absolute",
                                    alignSelf: "center",
                                    paddingHorizontal: 20,
                                    paddingVertical: 10,
                                    borderRadius: 8,
                                    zIndex: 9999
                                }}>
                                    <Text style={{ fontSize: 12, color: ColorPath.darkblack }}>{toast}</Text>
                                </View>
                            )}
                            <KeyboardAvoidingView
                                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                            >
                                <View
                                    style={[
                                        styles.modalViewModiFy,
                                        {
                                            backgroundColor:
                                                Theme === 'Dark' ? ColorPath.modal_background_dark : ColorPath.white,
                                            maxHeight: hp(88),
                                        },
                                    ]}>
                                    {renderSplitTPSLModalContent()}
                                    {/* 
                                    Partial Position Tab commented:
                                    <View>
                                        <View style={{ marginTop: hp(1.5), flexDirection: 'row' }}>
                                            <TouchableOpacity onPress={() => setEntire_position(1)}>
                                                <Text>Entire Position</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity onPress={() => onclickEntire()}>
                                                <Text>Partial Position</Text>
                                            </TouchableOpacity>
                                        </View>
                                        <View>{entire_position == 1 ? EntirePosition() : PartialPosition()}</View>
                                    </View>
                                    */}
                                </View>
                            </KeyboardAvoidingView>
                        </Modal>
                    </ScrollView>
                </View>
            </SafeAreaView>

            <SafeAreaView style={{ backgroundColor: Theme == 'Dark' ? ColorPath.blue : ColorPath.white }}>
                <View style={{ flex: 1, paddingHorizontal: wp(4), paddingVertical: hp(1) }}>
                    <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                        <Modal
                            animationType="slide"
                            transparent={true}
                            visible={modal_TP_Open}
                            onRequestClose={() => {
                                setModal_TP_Open(!modal_TP_Open);
                            }}>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                style={{ flex: 1, opacity: 0.5, backgroundColor: 'black' }}
                                onPress={() => {
                                    setModal_TP_Open(!modal_TP_Open);

                                }}></TouchableOpacity>
                            {toast !== "" && (
                                <View style={{
                                    backgroundColor: ColorPath.lightgreen, top: hp(7.5),
                                    position: "absolute",
                                    alignSelf: "center",
                                    paddingHorizontal: 20,
                                    paddingVertical: 10,
                                    borderRadius: 8,
                                    zIndex: 9999
                                }}>
                                    <Text style={{ fontSize: 12, color: ColorPath.darkblack }}>{toast}</Text>
                                </View>
                            )}
                            <KeyboardAvoidingView
                                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                            >
                                <View
                                    style={[
                                        styles.modalViewModiFy,
                                        {
                                            backgroundColor:
                                                Theme === 'Dark' ? ColorPath.modal_background_dark : ColorPath.white,
                                        },
                                    ]}>
                                    <Text
                                        style={[
                                            styles.title,
                                            {
                                                color: Theme === 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                fontSize: 18,
                                            },
                                        ]}>
                                        Add TP/SL
                                    </Text>

                                    <View style={[styles.infoRow, { marginTop: hp(2), borderBottomWidth: 1, borderBottomColor: Theme == 'Dark' ? ColorPath.borderDark : ColorPath.borderLight }]}>
                                        <View>
                                            <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Entry Price</Text>
                                            <Text style={[
                                                styles.value,
                                                {
                                                    color: Theme === 'Dark' ? ColorPath.lightgray4 : ColorPath.gray
                                                }
                                            ]}>
                                                {truncateDecimal(
                                                    parseFloat(openOrder_item?.order_price),
                                                    openOrder_item?.price_decimal
                                                ).toFixed(openOrder_item?.price_decimal)}
                                                {/* {openOrder_item?.order_price} */}
                                            </Text>
                                        </View>
                                        <View style={{ alignItems: 'center' }}>
                                            <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Quantity</Text>
                                            <Text style={[styles.value, { color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray }]}>{truncateDecimal(
                                                parseFloat(openOrder_item?.size),
                                                openOrder_item?.qty_decimal
                                            ).toFixed(openOrder_item?.qty_decimal)}</Text>
                                        </View>
                                        <View style={{ alignItems: 'flex-end' }}>
                                            <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Last Traded Price</Text>
                                            <Text style={[styles.value, { color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray }]}>{openOrder_item?.mark_price}</Text>
                                        </View>
                                    </View>
                                    <Text
                                        style={{
                                            color:
                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                            fontSize: 15,
                                        }}>
                                        Take Profit-By ROI
                                    </Text>

                                    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: hp(1), }}>
                                        <View style={{ position: 'relative' }}>
                                            <TextInput
                                                placeholder="Take Profit"
                                                keyboardType="decimal-pad"
                                                placeholderTextColor={
                                                    Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                                                }
                                                style={[
                                                    styles.inputbox_takeProfit_modiFy,
                                                    {
                                                        backgroundColor:
                                                            Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4,
                                                        color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                        paddingRight: 40,
                                                    },
                                                ]}
                                                maxLength={MaxLengthPrice_take_profit_open()}
                                                onChangeText={(text) =>
                                                    handlePriceChange_TakeProfit_open(text, openOrder_item)
                                                }
                                                value={take_profit_price_open}
                                                returnKeyType="done"
                                            />

                                            <TouchableOpacity
                                                onPress={() => {
                                                    setTake_profit_price_open('');
                                                    setRoi_percentage_TP_open('');
                                                }}
                                                style={{
                                                    position: 'absolute',
                                                    right: wp(0.6),
                                                    top: '50%',
                                                    transform: [{ translateY: -22 }],
                                                    zIndex: 1,
                                                }}>
                                                <Image source={ImagePath.eraser} style={[styles.erasericon, { tintColor: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]} />
                                            </TouchableOpacity>
                                        </View>

                                        <TextInput
                                            placeholder='ROI %'
                                            keyboardType="decimal-pad"
                                            placeholderTextColor={
                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                                            }
                                            style={[
                                                styles.inputbox_takeProfit_Roi,
                                                {
                                                    backgroundColor:
                                                        Theme == 'Dark'
                                                            ? ColorPath.blue
                                                            : ColorPath.lightgray4,
                                                    color:
                                                        Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                },
                                            ]}
                                            maxLength={MaxLengthRoi_take_profit_open()}
                                            onChangeText={handleRoiChange_TakeProfit_open}
                                            value={roi_percentage_TP_open}
                                            returnKeyType='done'
                                        />
                                    </View>
                                    {String(take_profit_price_open ?? '').trim() !== '' && (
                                        <Text
                                            style={{
                                                color: ColorPath.green,
                                                fontSize: 12,
                                                marginTop: hp(1),
                                            }}>
                                            Est. Profit: {formatUsdtAmount(calculatePnlUsdt(openOrder_item?.order_price, take_profit_price_open, openOrder_item?.size, openOrder_item?.side))} USDT
                                        </Text>
                                    )}
                                    <View>
                                        <Text
                                            style={{
                                                color:
                                                    Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                marginTop: hp(1.5),
                                                fontSize: 15,
                                            }}>
                                            Stop Loss-By ROI
                                        </Text>

                                        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: hp(1) }}>
                                            <View style={{ position: 'relative' }}>
                                                <TextInput
                                                    placeholder="Stop Loss"
                                                    keyboardType="decimal-pad"
                                                    placeholderTextColor={
                                                        Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                                                    }
                                                    style={[
                                                        styles.inputbox_takeProfit_modiFy,
                                                        {
                                                            backgroundColor:
                                                                Theme == 'Dark'
                                                                    ? ColorPath.blue
                                                                    : ColorPath.lightgray4,
                                                            color:
                                                                Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,

                                                        },
                                                    ]}
                                                    maxLength={MaxLengthPrice_SL_open()}
                                                    onChangeText={(text) =>
                                                        handlePriceChange_SL_open(text, openOrder_item)
                                                    }
                                                    value={stop_loss_price_open}
                                                    returnKeyType='done'
                                                />

                                                <TouchableOpacity
                                                    onPress={() => {
                                                        setStop_loss_price_open('');
                                                        setRoi_percentage_SL_open('');
                                                    }}
                                                    style={{
                                                        position: 'absolute',
                                                        right: wp(0.6),
                                                        top: '50%',
                                                        transform: [{ translateY: -22 }],
                                                        zIndex: 1,
                                                    }}>
                                                    <Image source={ImagePath.eraser} style={[styles.erasericon, { tintColor: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]} />
                                                </TouchableOpacity>
                                            </View>
                                            <TextInput
                                                placeholder='ROI %'
                                                placeholderTextColor={
                                                    Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                                                }
                                                style={[
                                                    styles.inputbox_takeProfit_Roi,
                                                    {
                                                        backgroundColor:
                                                            Theme == 'Dark'
                                                                ? ColorPath.blue
                                                                : ColorPath.lightgray4,
                                                        color:
                                                            Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                    },
                                                ]}
                                                value={roi_percentage_SL_open}
                                                maxLength={MaxLengthRoi_SL_open()}
                                                onChangeText={handleRoiChange_SL_open}
                                                returnKeyType='done'
                                                keyboardType="decimal-pad"
                                            />
                                        </View>

                                        {String(stop_loss_price_open ?? '').trim() !== '' && (
                                            <Text
                                                style={{
                                                    color: ColorPath.red,
                                                    fontSize: 12,
                                                    marginTop: hp(1),
                                                }}>
                                                Est. Loss: {formatUsdtAmount(calculatePnlUsdt(openOrder_item?.order_price, stop_loss_price_open, openOrder_item?.size, openOrder_item?.side))} USDT
                                            </Text>
                                        )}

                                        <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: hp(2) }}>
                                            <TouchableOpacity onPress={() => { Add_TP_Confirm_open() }} style={{ backgroundColor: ColorPath.lightgreen, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                                                <Text style={{ color: ColorPath.darkblack }}>Confirm</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity onPress={() => setModal_TP_Open(false)} style={{ backgroundColor: Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                                                <Text style={{ color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }}>Cancel</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                    <View>
                                    </View>
                                </View>
                            </KeyboardAvoidingView>
                        </Modal>
                    </ScrollView>
                </View>
            </SafeAreaView>

            <SafeAreaView style={{ backgroundColor: Theme == 'Dark' ? ColorPath.blue : ColorPath.white }}>
                <View style={{ flex: 1, paddingHorizontal: wp(4), paddingVertical: hp(1) }}>
                    <ScrollView showsVerticalScrollIndicator={false}>
                        <Modal
                            animationType="slide"
                            transparent={true}
                            visible={modal_modify}
                            onRequestClose={() => {
                                setModal_modify(!modal_modify);
                            }}>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                style={{ flex: 1, opacity: 0.5, backgroundColor: 'black' }}
                                onPress={() => {
                                    setModal_modify(!modal_modify);
                                }}></TouchableOpacity>
                            {toast !== "" && (
                                <View style={{
                                    backgroundColor: ColorPath.lightgreen, top: hp(7.5),
                                    position: "absolute",
                                    alignSelf: "center",
                                    paddingHorizontal: 20,
                                    paddingVertical: 10,
                                    borderRadius: 8,
                                    zIndex: 9999
                                }}>
                                    <Text style={{ fontSize: 12, color: ColorPath.darkblack }}>{toast}</Text>
                                </View>
                            )}
                            <KeyboardAvoidingView
                                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                            >
                                <View
                                    style={[
                                        styles.modalViewModiFy,
                                        {
                                            backgroundColor:
                                                Theme === 'Dark' ? ColorPath.modal_background_dark : ColorPath.white,
                                        },
                                    ]}>
                                    <Text
                                        style={[
                                            styles.title,
                                            {
                                                color: Theme === 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                fontSize: 18,
                                            },
                                        ]}>
                                        Modify
                                    </Text>

                                    <View style={[styles.infoRow, { marginTop: hp(2), borderBottomWidth: 1, borderBottomColor: Theme == 'Dark' ? ColorPath.borderDark : ColorPath.borderLight }]}>
                                        <View>
                                            <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Entry Price</Text>
                                            <Text style={[
                                                styles.value,
                                                {
                                                    color: Theme === 'Dark' ? ColorPath.lightgray4 : ColorPath.gray
                                                }
                                            ]}>
                                                {truncateDecimal(
                                                    parseFloat(openOrder_item?.order_price),
                                                    openOrder_item?.price_decimal
                                                ).toFixed(openOrder_item?.price_decimal)}
                                                {/* {openOrder_item?.order_price} */}
                                            </Text>
                                        </View>
                                        <View style={{ alignItems: 'center' }}>
                                            <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Quantity</Text>
                                            <Text style={[styles.value, { color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray }]}>{truncateDecimal(
                                                parseFloat(openOrder_item?.size),
                                                openOrder_item?.qty_decimal,
                                            ).toFixed(openOrder_item?.qty_decimal)}</Text>
                                        </View>
                                        <View style={{ alignItems: 'flex-end' }}>
                                            <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Last Traded Price</Text>
                                            <Text style={[styles.value, { color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray }]}>{openOrder_item?.mark_price}</Text>
                                        </View>
                                    </View>
                                    <Text
                                        style={{
                                            color:
                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                            fontSize: 15,
                                        }}>
                                        Order Price
                                    </Text>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: hp(1), }}>
                                        <View style={{ position: 'relative' }}>
                                            <TextInput
                                                placeholder="Order Price"
                                                keyboardType="decimal-pad"
                                                placeholderTextColor={
                                                    Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                                                }
                                                style={[
                                                    styles.inputbox_takeProfit_Quantity,
                                                    {
                                                        backgroundColor:
                                                            Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4,
                                                        color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                        paddingRight: 40,
                                                    },
                                                ]}
                                                maxLength={MaxLengthPrice_price_openorder_modify()}
                                                onChangeText={handlePriceChange_price_openorder_modify}
                                                value={price_open_order_modify}
                                                returnKeyType="done"
                                            />
                                        </View>
                                    </View>

                                    <View>
                                        <Text
                                            style={{
                                                color:
                                                    Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                marginTop: hp(1.5),
                                                fontSize: 15,
                                            }}>
                                            Order Quantity
                                        </Text>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: hp(1) }}>
                                            <TextInput
                                                placeholder="Order Quantity"
                                                keyboardType="decimal-pad"
                                                placeholderTextColor={
                                                    Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                                                }
                                                style={[
                                                    styles.inputbox_takeProfit_Quantity,
                                                    {
                                                        backgroundColor:
                                                            Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4,
                                                        color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                        paddingRight: 40,
                                                    },
                                                ]}
                                                maxLength={MaxLengthPrice_amount_openorder_modify()}
                                                onChangeText={handlePriceChange_amount_openorder_modify}
                                                value={amount_open_order_modify}
                                                returnKeyType="done"
                                            />
                                        </View>
                                        <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: hp(2) }}>
                                            <TouchableOpacity onPress={() => { handleModify() }} style={{ backgroundColor: ColorPath.lightgreen, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                                                <Text style={{ color: ColorPath.darkblack }}>Confirm</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity onPress={() => setModal_modify(false)} style={{ backgroundColor: Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                                                <Text style={{ color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }}>Cancel</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                    <View>
                                    </View>
                                </View>
                            </KeyboardAvoidingView>
                        </Modal>
                    </ScrollView>
                </View>
            </SafeAreaView>
            <Modal
                animationType="slide"
                transparent={true}
                visible={modalVisibleWarning}
                onRequestClose={() => {
                    setModalVisibleWarning(!modalVisibleWarning);
                }}>
                <View style={styles.centeredViewmodal}>
                    <View
                        style={[
                            styles.modalView_time,
                            {
                                backgroundColor: Theme == 'Dark' ? ColorPath.blue : ColorPath.white,
                                paddingVertical: hp(2),
                                width: wp(90),
                                alignSelf: 'center',
                            },
                        ]}>

                        <Image
                            source={ImagePath.warningicon}
                            style={{
                                width: wp(8),
                                height: hp(4),
                                resizeMode: 'contain',
                                alignSelf: 'center',
                            }}
                        />

                        <View style={styles.noticeBox}>
                            <Text
                                style={[
                                    styles.lockIcon,
                                    { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblue, },
                                ]}>
                                Are you sure you want to cancel all orders? {"   "} This will {""}
                                <Text
                                    style={[
                                        styles.lockIcon,
                                        { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblue, fontWeight: '600', },
                                    ]}>
                                    cancel all TP/SL & Trailing Stop orders.
                                </Text>
                            </Text>
                        </View>

                        <View style={styles.buttonRow}>
                            <TouchableOpacity
                                onPress={() => {
                                    setModalVisibleWarning(false);
                                }}
                                style={[
                                    styles.actionButton,
                                    { backgroundColor: Theme === 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4 },
                                ]}>
                                <Text
                                    style={{
                                        fontWeight: 'bold',
                                        color: Theme === 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                    }}>
                                    Cancel
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => {
                                    if (selectData_Open === "TP/SL") {
                                        Cancel_All(selectData_Open, token);
                                    }
                                    else if (selectData_Open === "Trailing Stop") {
                                        Cancel_All(selectData_Open, token);
                                    }
                                }}
                                style={[styles.actionButton, { backgroundColor: ColorPath.lightgreen }]}>
                                <Text style={{ fontWeight: 'bold', color: '#000' }}>
                                    Confirm
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            <SafeAreaView style={{ backgroundColor: Theme == 'Dark' ? ColorPath.blue : ColorPath.white }}>
                <View style={{ flex: 1, paddingHorizontal: wp(4), paddingVertical: hp(1) }}>
                    <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                        <Modal
                            animationType="slide"
                            transparent={true}
                            visible={modal_TS}
                            onRequestClose={() => {
                                setModal_TS(!modal_TS);
                            }}>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                style={{ flex: 1, opacity: 0.5, backgroundColor: 'black' }}
                                onPress={() => {
                                    setModal_TS(!modal_TS);

                                }}></TouchableOpacity>
                            {toast !== "" && (
                                <View style={{
                                    backgroundColor: ColorPath.lightgreen, top: hp(7.5),
                                    position: "absolute",
                                    alignSelf: "center",
                                    paddingHorizontal: 20,
                                    paddingVertical: 10,
                                    borderRadius: 8,
                                    zIndex: 9999
                                }}>
                                    <Text style={{ fontSize: 12, color: ColorPath.darkblack }}>{toast}</Text>
                                </View>
                            )}
                            <KeyboardAvoidingView
                                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                            >
                                <View
                                    style={[
                                        styles.modalViewModiFy,
                                        {
                                            backgroundColor:
                                                Theme === 'Dark' ? ColorPath.modal_background_dark : ColorPath.white,
                                        },
                                    ]}>
                                    <Text
                                        style={[
                                            styles.title,
                                            {
                                                color: Theme === 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                fontSize: 18,
                                            },
                                        ]}>
                                        Set Trailing Stop
                                    </Text>

                                    <View style={[styles.infoRow, { marginTop: hp(2), borderBottomWidth: 1, borderBottomColor: Theme == 'Dark' ? ColorPath.borderDark : ColorPath.borderLight }]}>
                                        <View>
                                            <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Entry Price</Text>
                                            <Text style={[
                                                styles.value,
                                                {
                                                    color: Theme === 'Dark' ? ColorPath.lightgray4 : ColorPath.gray, marginTop: hp(0.5)
                                                }
                                            ]}>
                                                {truncateDecimal(
                                                    parseFloat(position_item?.entry_price),
                                                    position_item?.price_decimal
                                                ).toFixed(position_item?.price_decimal)}
                                            </Text>
                                        </View>
                                        <View style={{ alignItems: 'center' }}>
                                            <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Last Traded Price</Text>
                                            <Text style={[styles.value, { color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray, marginTop: hp(0.5) }]}>{position_item?.mark_price}</Text>
                                        </View>
                                        <View>
                                            <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Liq. Price</Text>
                                            <Text style={[styles.value, { marginTop: hp(0.5), color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray }]}>{position_item?.liq_price === '' ? "--" : truncateDecimal(
                                                parseFloat(position_item?.liq_price),
                                                position_item?.price_decimal
                                            ).toFixed(position_item?.price_decimal)}</Text>
                                        </View>
                                    </View>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: hp(2), }}>
                                        <Text
                                            style={{
                                                color:
                                                    Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                fontSize: 15,
                                            }}>
                                            Retracement
                                        </Text>

                                        <Text
                                            style={{
                                                color:
                                                    Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                fontSize: 15,
                                            }}>
                                            BY Distance (USDT)
                                        </Text>
                                    </View>
                                    <View style={{ marginTop: hp(1), flexDirection: 'row', alignItems: 'center' }}>
                                        <TextInput
                                            placeholder=""
                                            keyboardType="decimal-pad"
                                            placeholderTextColor={
                                                Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                                            }
                                            style={[
                                                styles.inputbox_takeProfit_Quantity,
                                                {
                                                    backgroundColor:
                                                        Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4,
                                                    color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                    paddingRight: 40,
                                                },
                                            ]}
                                            maxLength={MaxLengthPrice_trailing_stop()}
                                            onChangeText={handlePriceChange_trailing_stop}
                                            value={trailing_stop}
                                            returnKeyType="done"
                                        />
                                        <TouchableOpacity
                                            onPress={() => {
                                                setTrailing_stop('');
                                            }}
                                            style={{
                                                position: 'absolute',
                                                right: wp(0.6),
                                                top: '50%',
                                                transform: [{ translateY: -22 }],
                                                zIndex: 1,
                                            }}>
                                            <Image source={ImagePath.eraser} style={[styles.erasericon, { tintColor: Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray }]} />
                                        </TouchableOpacity>
                                    </View>

                                    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: hp(2), }}>
                                        <TouchableOpacity onPress={() => ActivationPrice()}>
                                            <Image
                                                source={limit_TS ? ImagePath.checkfill : ImagePath.checkoutline}
                                                style={{ width: wp(4), height: hp(2), resizeMode: 'contain' }}
                                            />
                                        </TouchableOpacity>
                                        <Text
                                            style={{
                                                color:
                                                    Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray,
                                                fontSize: 15, marginLeft: wp(2)
                                            }}>
                                            Activation Price
                                        </Text>
                                    </View>

                                    {limit_TS && (
                                        <View style={{ marginTop: hp(2), }} >
                                            <TextInput
                                                placeholder="Price "
                                                keyboardType="decimal-pad"
                                                placeholderTextColor={
                                                    Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray
                                                }
                                                style={[
                                                    styles.inputbox_takeProfit_Quantity,
                                                    {
                                                        backgroundColor:
                                                            Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4,
                                                        color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                        paddingRight: 40,
                                                    },
                                                ]}
                                                maxLength={MaxLengthPrice_trailing_stop_price()}
                                                onChangeText={handlePriceChange_trailing_stop_limit}
                                                value={trailing_stop_price}
                                                returnKeyType="done"
                                            />
                                        </View>
                                    )}
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: hp(2) }}>
                                        <TouchableOpacity onPress={() => { Add_TP_Confirm() }} style={{ backgroundColor: ColorPath.lightgreen, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                                            <Text style={{ color: ColorPath.darkblack }}>Confirm</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity onPress={() => { Keyboard.dismiss(); setModal_TS(false); }} style={{ backgroundColor: Theme == 'Dark' ? ColorPath.blue : ColorPath.lightgray4, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                                            <Text style={{ color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }}>Cancel</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            </KeyboardAvoidingView>
                        </Modal>
                    </ScrollView>
                </View>
            </SafeAreaView>

            <SafeAreaView style={{ backgroundColor: Theme == 'Dark' ? ColorPath.blue : ColorPath.white }}>
                <View style={{ flex: 1, paddingHorizontal: wp(4), paddingVertical: hp(1) }}>
                    <ScrollView showsVerticalScrollIndicator={false}>
                        <Modal
                            animationType="slide"
                            transparent={true}
                            visible={modal_deposit}
                            onRequestClose={() => {
                                setModal_deposit(!modal_deposit);
                            }}
                        >
                            <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }}>

                                {toast !== "" && (
                                    <View style={{
                                        backgroundColor: ColorPath.lightgreen,
                                        top: hp(7.5),
                                        position: "absolute",
                                        alignSelf: "center",
                                        paddingHorizontal: 20,
                                        paddingVertical: 10,
                                        borderRadius: 8,
                                        zIndex: 9999
                                    }}>
                                        <Text style={{ fontSize: 12, color: ColorPath.darkblack }}>{toast}</Text>
                                    </View>
                                )}

                                <KeyboardAvoidingView
                                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                                >
                                    <View
                                        style={[
                                            styles.modalViewModiFy,
                                            {
                                                backgroundColor: Theme === 'Dark' ? ColorPath.blue : ColorPath.white,
                                                paddingVertical: hp(3),
                                                width: wp(90),
                                                borderRadius: 12,
                                                alignSelf: "center",
                                            },
                                        ]}
                                    >
                                        <Text
                                            style={[
                                                styles.title,
                                                {
                                                    color: Theme === 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                    fontSize: 18,
                                                    textAlign: "center",
                                                },
                                            ]}
                                        >
                                            Deposit Amount
                                        </Text>

                                        <View style={{ marginTop: hp(2), flexDirection: 'row', alignItems: 'center' }}>
                                            <TextInput
                                                placeholder="Amount"
                                                keyboardType="decimal-pad"
                                                placeholderTextColor={Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray}
                                                style={[
                                                    styles.inputbox_takeProfit_Quantity,
                                                    {
                                                        backgroundColor: Theme == 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4,
                                                        color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                        paddingRight: 40,
                                                        flex: 1,
                                                    },
                                                ]}
                                                value={deposit_amount}
                                                onChangeText={(text) => setDeposit_amount(text)}
                                                returnKeyType="done"
                                            />
                                            <Text style={{ position: 'absolute', right: wp(4), color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }}>
                                                USD
                                            </Text>
                                        </View>

                                        <View>
                                            <Text style={{ color: Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray, marginTop: hp(1.5), fontSize: 15, paddingHorizontal: wp(2) }}>
                                                Avbl Bal : {parseFloat(usdtBal).toString()} USDT
                                            </Text>
                                        </View>

                                        <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: hp(2) }}>
                                            <TouchableOpacity onPress={() => { Add_TP_Confirm_deposit() }}
                                                style={{ backgroundColor: ColorPath.lightgreen, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                                                <Text style={{ color: ColorPath.darkblack }}>Confirm</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity onPress={() => setModal_deposit(false)}
                                                style={{ backgroundColor: Theme == 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                                                <Text style={{ color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }}>Cancel</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                </KeyboardAvoidingView>
                            </View>
                        </Modal>
                    </ScrollView>
                </View>
            </SafeAreaView>

            <SafeAreaView style={{ backgroundColor: Theme == 'Dark' ? ColorPath.blue : ColorPath.white }}>
                <View style={{ flex: 1, paddingHorizontal: wp(4), paddingVertical: hp(1) }}>
                    <ScrollView showsVerticalScrollIndicator={false}>
                        <Modal
                            animationType="slide"
                            transparent={true}
                            visible={modal_withdraw}
                            onRequestClose={() => {
                                setModal_withdraw(!modal_withdraw);
                            }}
                        >
                            <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }}>
                                {toast !== "" && (
                                    <View style={{
                                        backgroundColor: ColorPath.lightgreen,
                                        top: hp(7.5),
                                        position: "absolute",
                                        alignSelf: "center",
                                        paddingHorizontal: 20,
                                        paddingVertical: 10,
                                        borderRadius: 8,
                                        zIndex: 9999
                                    }}>
                                        <Text style={{ fontSize: 12, color: ColorPath.darkblack }}>{toast}</Text>
                                    </View>
                                )}

                                <KeyboardAvoidingView
                                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                                >
                                    <View
                                        style={[
                                            styles.modalViewModiFy,
                                            {
                                                backgroundColor: Theme === 'Dark' ? ColorPath.blue : ColorPath.white,
                                                paddingVertical: hp(3),
                                                width: wp(90),
                                                borderRadius: 12,
                                                alignSelf: "center",
                                            },
                                        ]}
                                    >
                                        <Text
                                            style={[
                                                styles.title,
                                                {
                                                    color: Theme === 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                    fontSize: 18,
                                                    textAlign: "center",
                                                },
                                            ]}
                                        >
                                            Withdraw Amount
                                        </Text>

                                        <View style={{ marginTop: hp(2), flexDirection: 'row', alignItems: 'center' }}>
                                            <TextInput
                                                placeholder="Amount"
                                                keyboardType="decimal-pad"
                                                placeholderTextColor={Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray}
                                                style={[
                                                    styles.inputbox_takeProfit_Quantity,
                                                    {
                                                        backgroundColor: Theme == 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4,
                                                        color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                        paddingRight: 40,
                                                        flex: 1,
                                                    },
                                                ]}
                                                value={withdraw_amount}
                                                onChangeText={(text) => setWithdraw_amount(text)}
                                                returnKeyType="done"
                                            />
                                            <Text style={{
                                                position: 'absolute',
                                                right: wp(4), color:
                                                    Theme == 'Dark' ?
                                                        ColorPath.white
                                                        : ColorPath.darkblack
                                            }}>
                                                USD
                                            </Text>
                                        </View>

                                        <View>
                                            <Text style={{
                                                color: Theme == 'Dark' ?
                                                    ColorPath.lightgray : ColorPath.gray, marginTop: hp(1.5),
                                                fontSize: 15, paddingHorizontal: wp(2.3)
                                            }}>
                                                Avbl Bal : {parseFloat(balance).toString()} USDT
                                            </Text>
                                        </View>

                                        <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: hp(2) }}>
                                            <TouchableOpacity onPress={() => { Add_TP_Confirm_withdraw() }}
                                                style={{ backgroundColor: ColorPath.lightgreen, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                                                <Text style={{ color: ColorPath.darkblack }}>Confirm</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity onPress={() => setModal_withdraw(false)}
                                                style={{ backgroundColor: Theme == 'Dark' ? ColorPath.bluedark : ColorPath.lightgray4, padding: 12, borderRadius: 8, width: '45%', alignItems: 'center' }}>
                                                <Text style={{ color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }}>Cancel</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                </KeyboardAvoidingView>
                            </View>
                        </Modal>
                    </ScrollView>
                </View>
            </SafeAreaView>

            <SafeAreaView style={{ backgroundColor: Theme == 'Dark' ? ColorPath.blue : ColorPath.white }}>
                <View style={{ flex: 1, paddingHorizontal: wp(4), paddingVertical: hp(1) }}>
                    <ScrollView showsVerticalScrollIndicator={false}>
                        <Modal
                            animationType="slide"
                            transparent={true}
                            visible={modal_AM}
                            onRequestClose={() => {
                                setModal_AM(!modal_AM);
                            }}>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                style={{ flex: 1, opacity: 0.5, backgroundColor: 'black' }}
                                onPress={() => {
                                    setModal_AM(!modal_AM);

                                }}></TouchableOpacity>
                            {toast !== "" && (
                                <View style={{
                                    backgroundColor: ColorPath.lightgreen, top: hp(7.5),
                                    position: "absolute",
                                    alignSelf: "center",
                                    paddingHorizontal: 20,
                                    paddingVertical: 10,
                                    borderRadius: 8,
                                    zIndex: 9999
                                }}>
                                    <Text style={{ fontSize: 12, color: ColorPath.darkblack }}>{toast}</Text>
                                </View>
                            )}
                            <KeyboardAvoidingView
                                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                            >
                                <View
                                    style={[
                                        styles.modalViewModiFy,
                                        {
                                            backgroundColor:
                                                Theme === 'Dark' ? ColorPath.modal_background_dark : ColorPath.white,
                                        },
                                    ]}>
                                    <Text
                                        style={[
                                            styles.title,
                                            {
                                                color: Theme === 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                fontSize: 18,
                                            },
                                        ]}>
                                        Adjust Initial Margin
                                    </Text>

                                    <View
                                        style={{
                                            marginTop: hp(1.5),
                                            flexDirection: 'row',
                                        }}>
                                        <View>
                                            <TouchableOpacity
                                                activeOpacity={0.8}
                                                style={{
                                                    alignItems: 'center', paddingVertical: hp(0.4),
                                                }}
                                                onPress={() => {
                                                    setIncrease_margin(1);
                                                    if (!clicked_increase_position) {
                                                        setClicked_increase_position(true);
                                                        setClicked_decrease_position(false);
                                                    }
                                                }}
                                                disabled={clicked_increase_position}>
                                                <Text
                                                    style={{
                                                        color:
                                                            Theme == 'Dark'
                                                                ? increase_margin == 1
                                                                    ? ColorPath.white
                                                                    : ColorPath.lightgray2
                                                                : increase_margin == 1
                                                                    ? ColorPath.darkblack
                                                                    : ColorPath.lightgray2,
                                                        fontFamily: FontPath.Poppins_Medium,
                                                        fontWeight: '400',
                                                        textAlign: 'center',
                                                        fontSize: 15,
                                                        marginHorizontal: increase_margin == 0 ? 0 : wp(0.7), marginRight: wp(2)
                                                    }}>
                                                    Increase(+)
                                                </Text>
                                            </TouchableOpacity>
                                            <Image
                                                source={ImagePath.yellowline}
                                                style={{
                                                    width: wp(8),
                                                    height: hp(4),
                                                    resizeMode: 'contain',
                                                    marginLeft: wp(6),
                                                    marginTop: hp(-1.5),
                                                    tintColor:
                                                        Theme == 'Dark'
                                                            ? increase_margin == 1
                                                                ? ColorPath.lightgreen
                                                                : ColorPath.modal_background_dark
                                                            : increase_margin == 1
                                                                ? ColorPath.lightgreen
                                                                : ColorPath.white,
                                                }}
                                            />
                                        </View>
                                        <View>
                                            <TouchableOpacity
                                                activeOpacity={0.8}
                                                style={{
                                                    alignItems: 'center', paddingVertical: hp(0.4),
                                                    paddingHorizontal: wp(1.8),
                                                }}
                                                onPress={() => {
                                                    onclickIncrease();
                                                    if (!clicked_decrease_position) {
                                                        setClicked_decrease_position(true);
                                                        setClicked_increase_position(false);
                                                    }
                                                }}
                                                disabled={clicked_decrease_position}>
                                                <Text
                                                    style={{
                                                        color:
                                                            Theme == 'Dark'
                                                                ? increase_margin == 2
                                                                    ? ColorPath.white
                                                                    : ColorPath.lightgray2
                                                                : increase_margin == 2
                                                                    ? ColorPath.darkblack
                                                                    : ColorPath.lightgray2,
                                                        fontFamily: FontPath.Poppins_Medium,
                                                        fontWeight: '400',
                                                        textAlign: 'center',
                                                        fontSize: 15,
                                                        marginHorizontal: increase_margin == 0 ? 0 : wp(0.7), marginRight: wp(2)
                                                    }}>
                                                    Decrease(-)
                                                </Text>
                                            </TouchableOpacity>
                                            <Image
                                                source={ImagePath.yellowline}
                                                style={{
                                                    width: wp(8),
                                                    height: hp(4),
                                                    resizeMode: 'contain',
                                                    marginTop: hp(-1.5),
                                                    marginLeft: wp(8),
                                                    tintColor:
                                                        Theme == 'Dark'
                                                            ? increase_margin == 2
                                                                ? ColorPath.lightgreen
                                                                : ColorPath.modal_background_dark
                                                            : increase_margin == 2
                                                                ? ColorPath.lightgreen
                                                                : ColorPath.white,
                                                }}
                                            />
                                        </View>
                                    </View>
                                    <View>{increase_margin == 1 ? IncreaseMargin() : DecreaseMargin()}</View>
                                </View>
                            </KeyboardAvoidingView>
                        </Modal>
                    </ScrollView>
                </View>
            </SafeAreaView>

            <SafeAreaView style={{ backgroundColor: Theme == 'Dark' ? ColorPath.blue : ColorPath.white }}>
                <View style={{ flex: 1, paddingHorizontal: wp(4), paddingVertical: hp(1) }}>
                    <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                        <Modal
                            animationType="slide"
                            transparent={true}
                            visible={modal_close_by}
                            onRequestClose={() => {
                                setModal_close_by(!modal_close_by);
                            }}>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                style={{ flex: 1, opacity: 0.5, backgroundColor: 'black' }}
                                onPress={() => {
                                    setModal_close_by(!modal_close_by);

                                }}></TouchableOpacity>
                            {toast !== "" && (
                                <View style={{
                                    backgroundColor: ColorPath.lightgreen, top: hp(7.5),
                                    position: "absolute",
                                    alignSelf: "center",
                                    paddingHorizontal: 20,
                                    paddingVertical: 10,
                                    borderRadius: 8,
                                    zIndex: 9999
                                }}>
                                    <Text style={{ fontSize: 12, color: ColorPath.darkblack }}>{toast}</Text>
                                </View>
                            )}
                            <KeyboardAvoidingView
                                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                            >
                                <View
                                    style={[
                                        styles.modalViewModiFy,
                                        {
                                            backgroundColor:
                                                Theme === 'Dark' ? ColorPath.modal_background_dark : ColorPath.white,
                                        },
                                    ]}>
                                    <Text
                                        style={[
                                            styles.title,
                                            {
                                                color: Theme === 'Dark' ? ColorPath.white : ColorPath.darkblack,
                                                fontSize: 18,
                                            },
                                        ]}>
                                        Position Close
                                    </Text>
                                    <View style={[styles.infoRow, { marginTop: hp(2), borderBottomWidth: 1, borderBottomColor: Theme == 'Dark' ? ColorPath.borderDark : ColorPath.borderLight }]}>
                                        <View>
                                            <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Quantity</Text>
                                            <Text style={[styles.value, { color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray, marginTop: hp(0.5) }]}>{truncateDecimal(
                                                parseFloat(position_item?.size),
                                                position_item?.qty_decimal,
                                            ).toFixed(position_item?.qty_decimal)}</Text>
                                        </View>
                                        <View style={{ alignItems: 'center' }}>
                                            <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Entry Price</Text>
                                            <Text style={[styles.value, { color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray, marginTop: hp(0.5) }]}>{truncateDecimal(
                                                parseFloat(position_item?.entry_price),
                                                position_item?.price_decimal,
                                            ).toFixed(position_item?.price_decimal)}</Text>
                                        </View>
                                        <View style={{ alignItems: 'flex-end' }}>
                                            <Text style={[styles.label, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Mark Price</Text>
                                            <Text style={[styles.value, { color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray, marginTop: hp(0.5) }]}>{position_item?.mark_price}</Text>
                                        </View>
                                    </View>
                                    <View
                                        style={{
                                            marginTop: hp(1.5),
                                            flexDirection: 'row',
                                        }}>

                                        <View>
                                            <TouchableOpacity
                                                activeOpacity={0.8}
                                                style={{
                                                    alignItems: 'center', paddingVertical: hp(0.4),
                                                    paddingHorizontal: wp(1.8),
                                                }}
                                                onPress={() => {
                                                    onclick_limit_close();
                                                    // if (!clicked_market_close) {
                                                    //     setClicked_market_close(true);
                                                    //     setClicked_limit_close(false);
                                                    // }
                                                }}
                                            // disabled={clicked_market_close}
                                            >
                                                <Text
                                                    style={{
                                                        color:
                                                            Theme == 'Dark'
                                                                ? limit_close == 1
                                                                    ? ColorPath.white
                                                                    : ColorPath.lightgray2
                                                                : limit_close == 1
                                                                    ? ColorPath.darkblack
                                                                    : ColorPath.lightgray2,
                                                        fontFamily: FontPath.Poppins_Medium,
                                                        fontWeight: '400',
                                                        textAlign: 'center',
                                                        fontSize: 15,
                                                        marginHorizontal: limit_close == 0 ? 0 : wp(0.7), marginRight: wp(2)
                                                    }}>
                                                    Market Close
                                                </Text>
                                            </TouchableOpacity>
                                            <Image
                                                source={ImagePath.yellowline}
                                                style={{
                                                    width: wp(8),
                                                    height: hp(4),
                                                    resizeMode: 'contain',
                                                    marginTop: hp(-1.5),
                                                    marginLeft: wp(8),
                                                    tintColor:
                                                        Theme == 'Dark'
                                                            ? limit_close == 1
                                                                ? ColorPath.lightgreen
                                                                : ColorPath.modal_background_dark
                                                            : limit_close == 1
                                                                ? ColorPath.lightgreen
                                                                : ColorPath.white,
                                                }}
                                            />
                                        </View>
                                        <View>
                                            <TouchableOpacity
                                                activeOpacity={0.8}
                                                style={{
                                                    alignItems: 'center', paddingVertical: hp(0.4),
                                                }}
                                                onPress={() => {
                                                    setLimit_close(2);
                                                    // if (!clicked_limit_close) {
                                                    //     setClicked_limit_close(true);
                                                    //     setClicked_market_close(false);
                                                    // }
                                                }}
                                            // disabled={clicked_limit_close}
                                            >
                                                <Text
                                                    style={{
                                                        color:
                                                            Theme == 'Dark'
                                                                ? limit_close == 2
                                                                    ? ColorPath.white
                                                                    : ColorPath.lightgray2
                                                                : limit_close == 2
                                                                    ? ColorPath.darkblack
                                                                    : ColorPath.lightgray2,
                                                        fontFamily: FontPath.Poppins_Medium,
                                                        fontWeight: '400',
                                                        textAlign: 'center',
                                                        fontSize: 15,
                                                        marginHorizontal: limit_close == 0 ? 0 : wp(0.7), marginRight: wp(2)
                                                    }}>
                                                    Limit Close
                                                </Text>
                                            </TouchableOpacity>
                                            <Image
                                                source={ImagePath.yellowline}
                                                style={{
                                                    width: wp(8),
                                                    height: hp(4),
                                                    resizeMode: 'contain',
                                                    marginLeft: wp(6),
                                                    marginTop: hp(-1.5),
                                                    tintColor:
                                                        Theme == 'Dark'
                                                            ? limit_close == 2
                                                                ? ColorPath.lightgreen
                                                                : ColorPath.modal_background_dark
                                                            : limit_close == 2
                                                                ? ColorPath.lightgreen
                                                                : ColorPath.white,
                                                }}
                                            />
                                        </View>
                                    </View>
                                    <View>{limit_close == 1 ? Market_Close() : Limit_Close()}</View>
                                </View>
                            </KeyboardAvoidingView>
                        </Modal>
                    </ScrollView>
                </View>
            </SafeAreaView>
            <Modal
                visible={modalVisible_usdt}
                transparent
                animationType="fade"
                onRequestClose={() => setModalVisible_usdt(false)}
            >
                <View style={styles.overlay}>
                    <View style={[
                        styles.modalContainer_usdt,
                        { backgroundColor: Theme == 'Dark' ? ColorPath.modal_background_dark : ColorPath.white }
                    ]}>
                        <TouchableOpacity onPress={() => setModalVisible_usdt(false)}>
                            <Image
                                source={ImagePath.rongicon}
                                style={{
                                    width: wp(5),
                                    height: wp(5),
                                    tintColor: Theme === "Dark" ? ColorPath.white : ColorPath.darkblack,
                                    alignSelf: 'flex-end'
                                }}
                            />
                        </TouchableOpacity>
                        <Text style={[
                            styles.title_usdt,
                            { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }
                        ]}>
                            Order Placement Preferences
                        </Text>

                        <TouchableOpacity
                            style={styles.optionRow}
                            onPress={() => {
                                setSelectData_usdt
                                    (WebSocketUrl === '' ? 'BTC' :
                                        currenciesdata?.base_coin), setModalVisible_usdt(false),
                                    setAmountBuy('')
                            }}
                        >
                            <Image
                                source={
                                    selectData_usdt === (WebSocketUrl === '' ? 'BTC' : currenciesdata?.base_coin)
                                        ? ImagePath.radiobuttonfill
                                        : ImagePath.radiobutton
                                }
                                style={{
                                    height: 20,
                                    width: 20,
                                    marginRight: 10,
                                    resizeMode: 'contain',
                                }}
                            />
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.optionTitle, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Order by Qty</Text>
                                <Text style={[styles.optionDesc, { color: Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray }]}>
                                    Please enter your order qty denominated in {WebSocketUrl === '' ? 'BTC' : currenciesdata?.base_coin} terms.
                                </Text>
                            </View>
                            <Text style={[styles.unitText, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>{WebSocketUrl === '' ? 'BTC' : currenciesdata?.base_coin}</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.optionRow}
                            onPress={() => {
                                setSelectData_usdt('USDT'),
                                    setModalVisible_usdt(false),
                                    setAmountBuy('')
                            }}
                        >
                            <Image
                                source={selectData_usdt === 'USDT'
                                    ? ImagePath.radiobuttonfill
                                    : ImagePath.radiobutton
                                }
                                style={{
                                    height: 20,
                                    width: 20,
                                    marginRight: 10,
                                    resizeMode: 'contain',
                                }}
                            />
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.optionTitle, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>Order by Value</Text>
                                <Text style={[styles.optionDesc, { color: Theme == 'Dark' ? ColorPath.lightgray : ColorPath.gray }]}>
                                    Please enter your desired order value. You can modify the required
                                    margin by adjusting the applied leverage.
                                </Text>
                            </View>
                            <Text style={[styles.unitText, { color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack }]}>USDT</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            <Modal
                visible={tradingPreferencesModal}
                transparent={true}
                animationType="slide"
                onRequestClose={() => setTradingPreferencesModal(false)}
            >
                <View style={{
                    flex: 1,
                    backgroundColor: 'rgba(0,0,0,0.5)',
                    justifyContent: 'flex-end'
                }}>

                    <TouchableWithoutFeedback onPress={() => setTradingPreferencesModal(false)}>
                        <View style={{ flex: 1 }} />
                    </TouchableWithoutFeedback>

                    <View style={{
                        height: '30%',
                        backgroundColor: Theme == 'Dark' ? ColorPath.modal_background_dark : ColorPath.white,
                        borderTopLeftRadius: 20,
                        borderTopRightRadius: 20,
                        paddingTop: hp(1)
                    }}>

                        <View style={styles.prefHeaderRow}>

                            <View style={{ flex: 1, alignItems: 'flex-start', paddingLeft: wp(4) }}  >
                                <Text style={[styles.prefHeaderTitle, {
                                    color: Theme == 'Dark'
                                        ? ColorPath.white
                                        : ColorPath.darkblack,
                                }]}>
                                    Trading Preferences
                                </Text>
                            </View>
                            <View style={{ flex: 1, alignItems: 'flex-end' }}>
                                <TouchableOpacity
                                    onPress={() => setTradingPreferencesModal(false)}
                                    style={styles.prefBackBtn}
                                >
                                    <Image
                                        source={ImagePath.rongicon}
                                        style={[styles.arrowicon, {
                                            tintColor: Theme == 'Dark'
                                                ? ColorPath.white
                                                : ColorPath.darkblack
                                        }]}
                                    />
                                </TouchableOpacity>
                            </View>
                        </View>

                        <ScrollView
                            contentContainerStyle={styles.prefScroll}
                            showsVerticalScrollIndicator={false}
                        >

                            <TouchableOpacity
                                style={[styles.prefRow, {
                                    borderBottomColor: Theme == 'Dark'
                                        ? ColorPath.borderDark
                                        : ColorPath.borderLight
                                }]}
                                onPress={() => {
                                    setPositionModeModal(true);
                                    setFuturesPositionMode(positionModeType);
                                    setTradingPreferencesModal(false);
                                }}
                            >
                                <Text style={[styles.prefRowLabel, {
                                    color: Theme == 'Dark'
                                        ? ColorPath.white
                                        : ColorPath.darkblack
                                }]}>
                                    Position Mode
                                </Text>

                                <View style={styles.prefRowRight}>
                                    <Text style={[styles.prefRowValue, {
                                        color: Theme == 'Dark'
                                            ? ColorPath.lightgray4
                                            : ColorPath.gray
                                    }]}>
                                        {positionModeType !== 'Hedge'
                                            ? 'One-way'
                                            : 'Hedge'}
                                    </Text>

                                    <Text style={[styles.prefArrow, {
                                        color: Theme == 'Dark'
                                            ? ColorPath.lightgray4
                                            : ColorPath.gray
                                    }]}>
                                        ›
                                    </Text>
                                </View>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[styles.prefRow, {
                                    borderBottomColor: Theme == 'Dark'
                                        ? ColorPath.borderDark
                                        : ColorPath.borderLight
                                }]}
                                onPress={() => {
                                    if (token) {
                                        setModalVisibleCross(true);
                                        setTradingPreferencesModal(false);
                                    } else {
                                        navigation.navigate('TokenNull')
                                    }
                                }}
                            >
                                <Text style={[styles.prefRowLabel, {
                                    color: Theme == 'Dark'
                                        ? ColorPath.white
                                        : ColorPath.darkblack
                                }]}>
                                    Margin Mode
                                </Text>

                                <Text style={[styles.prefArrow, {
                                    color: Theme == 'Dark'
                                        ? ColorPath.lightgray4
                                        : ColorPath.gray
                                }]}>
                                    ›
                                </Text>
                            </TouchableOpacity>

                        </ScrollView>
                    </View>
                </View>
            </Modal>

            <Modal
                visible={positionModeModal}
                transparent
                animationType="slide"
                onRequestClose={() => setPositionModeModal(false)}
            >
                <View style={{
                    flex: 1,
                    backgroundColor: 'rgba(0,0,0,0.5)',
                    justifyContent: 'flex-end'
                }}>

                    {/* OUTSIDE TAP CLOSE */}
                    <TouchableWithoutFeedback onPress={() => setPositionModeModal(false)}>
                        <View style={{ flex: 1 }} />
                    </TouchableWithoutFeedback>

                    {/* BOTTOM SHEET */}
                    <View style={{
                        maxHeight: '50%',
                        backgroundColor: Theme == 'Dark' ? ColorPath.modal_background_dark : ColorPath.white,
                        borderTopLeftRadius: 20,
                        borderTopRightRadius: 20,
                        paddingHorizontal: wp(5),
                        paddingVertical: hp(2.2),
                    }}>

                        {/* HEADER */}
                        <View style={{
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: hp(1.4),
                        }}>
                            <Text style={{
                                fontSize: 18,
                                fontFamily: FontPath.Poppins_Medium,
                                color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack
                            }}>
                                Position Mode
                            </Text>

                            <TouchableOpacity onPress={() => setPositionModeModal(false)}>
                                <Text style={{
                                    fontSize: 26,
                                    color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack
                                }}>✕</Text>
                            </TouchableOpacity>
                        </View>

                        <TouchableOpacity
                            style={{ flexDirection: 'row', }}
                            onPress={() => setFuturesPositionMode('One-Way')}
                        >
                            <Image
                                source={futuresPositionMode !== 'Hedge'
                                    ? ImagePath.radiobuttonfill
                                    : ImagePath.radiobutton}
                                style={{ width: wp(10), height: wp(5), resizeMode: 'contain', marginRight: wp(3) }}
                            />

                            <View style={{ flex: 1 }}>
                                <Text style={{
                                    fontSize: 16,
                                    lineHeight: 22,
                                    fontFamily: FontPath.Poppins_Medium,
                                    color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack
                                }}>
                                    One-Way Mode
                                </Text>

                                <Text style={{
                                    fontSize: 14,
                                    lineHeight: 22,
                                    color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray
                                }}>
                                    Under one-way mode, you can hold either a long or a short position of a contract.
                                </Text>
                            </View>
                        </TouchableOpacity>

                        {/* OPTION 2 */}
                        <TouchableOpacity
                            style={{ flexDirection: 'row', marginTop: hp(1.4) }}
                            onPress={() => setFuturesPositionMode('Hedge')}
                        >
                            <Image
                                source={futuresPositionMode == 'Hedge'
                                    ? ImagePath.radiobuttonfill
                                    : ImagePath.radiobutton}
                                style={{ width: wp(10), height: wp(5), resizeMode: 'contain', marginRight: wp(3) }}
                            />

                            <View style={{ flex: 1 }}>
                                <Text style={{
                                    fontSize: 16,
                                    lineHeight: 22,
                                    fontFamily: FontPath.Poppins_Medium,
                                    color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack
                                }}>
                                    Hedge Mode
                                </Text>

                                <Text style={{
                                    fontSize: 14,
                                    lineHeight: 22,
                                    color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray
                                }}>
                                    Under hedge mode, you can simultaneously hold both long and short positions.
                                </Text>
                            </View>
                        </TouchableOpacity>

                        {/* NOTE */}
                        <Text style={{
                            fontSize: 13,
                            lineHeight: 22,
                            marginTop: hp(1.8),
                            color: Theme == 'Dark' ? ColorPath.lightgray4 : ColorPath.gray
                        }}>
                            It is not allowed to switch between modes while positions or orders exist.
                        </Text>

                        {/* APPLY ALL */}
                        <TouchableOpacity
                            style={{ flexDirection: 'row', alignItems: 'center', marginTop: hp(1.8) }}
                            onPress={() => setApplyAllUsdtPairs(!applyAllUsdtPairs)}
                        >
                            <Image
                                source={applyAllUsdtPairs ? ImagePath.checkfill : ImagePath.checkoutline}
                                style={{ width: 20, height: 20, resizeMode: 'contain', marginRight: wp(2.5) }}
                            />

                            <Text style={{
                                fontSize: 15,
                                fontFamily: FontPath.Poppins_Medium,
                                color: Theme == 'Dark' ? ColorPath.white : ColorPath.darkblack
                            }}>
                                Apply to all USDT-Perp pairs
                            </Text>
                        </TouchableOpacity>

                        {/* BUTTON */}
                        <TouchableOpacity
                            style={{
                                marginTop: hp(2.2),
                                backgroundColor: ColorPath.lightgreen,
                                borderRadius: 10,
                                paddingVertical: hp(1),
                                alignItems: 'center',
                            }}
                            onPress={() => {
                                Swich_position_mode();
                            }}
                        >
                            <Text style={{
                                color: ColorPath.darkblack,
                                fontSize: 20,
                                fontFamily: FontPath.Poppins_Medium,
                            }}>
                                OK
                            </Text>
                        </TouchableOpacity>

                    </View>
                </View>
            </Modal>
            <EnforceKycModal
                visible={showEnforceKycModal}
                theme={Theme}
                onClose={() => setShowEnforceKycModal(false)}
                onContinue={openKycFlowFromModal}
                navigation={navigation}
            />
            {loader && <ActivityIndicatorApp loaderVisible={loader} />}
        </SafeAreaView >
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    edit_icon: {
        width: wp(4),
        height: hp(2),
        resizeMode: 'contain',
    },
    button: {
        paddingVertical: hp(0.8),
        width: wp(25),
    },
    numbert: {
        fontSize: 13,
        fontFamily: FontPath.Poppins_Medium,
        marginTop: hp(1),
    },
    greenboxModiFy: {
        backgroundColor: ColorPath.lightgreen,
        paddingVertical: hp(1),
        borderRadius: 8,
        alignItems: 'center',
        marginTop: hp(2),
    },
    buttontext: {
        color: ColorPath.darkblack,
        fontSize: 12,
        fontFamily: FontPath.Poppins_Medium,
        textAlign: 'center',
    },

    price: {
        fontSize: 12,
        fontFamily: FontPath.Poppins_Medium,
    },

    greenbox: {
        paddingVertical: hp(0.5),
        borderRadius: 8,
        alignItems: 'center',
        marginTop: hp(1),
    },

    inputbox: {
        width: wp(35),
        paddingHorizontal: wp(3),
        height: hp(5),
        textAlign: 'center',
    },

    inputbox_takeProfit: {
        width: wp(30),
        paddingHorizontal: wp(3),
        height: hp(5),
        textAlign: 'center',
        borderTopLeftRadius: 8, borderBottomLeftRadius: 8,
    },

    searchicon: {
        height: hp(2),
        width: wp(4),
        resizeMode: 'contain',
        position: 'absolute',
        top: hp(3.3),
        left: wp(3),
    },
    arrowicon: {
        width: wp(5),
        height: hp(2.5),
        resizeMode: 'contain',
    },
    settings_card_icon: {
        width: wp(4),
        height: hp(2),
        resizeMode: 'contain',
    },
    tradingPrefTrigger: {
        position: 'absolute',
        top: 0,
        right: 0,
        marginTop: hp(-4.5),
        marginRight: wp(0.5),
        padding: 4,
        zIndex: 20,
    },
    prefContainer: {
        flex: 1,
    },
    prefHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: hp(2),
    },
    prefBackBtn: {
        width: wp(8),
        height: hp(4),
    },
    prefHeaderTitle: {
        fontSize: 18,
        fontFamily: FontPath.Poppins_Medium,
    },
    prefScroll: {
        paddingHorizontal: wp(4),
        paddingTop: hp(2),
        paddingBottom: hp(4),
    },
    prefGroupTitle: {
        fontSize: 15,
        marginBottom: hp(1),
        fontFamily: FontPath.Poppins_Medium,
    },
    prefRow: {
        minHeight: hp(7.5),
        borderBottomWidth: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    prefRowLabel: {
        fontSize: 15,
        fontFamily: FontPath.Poppins_Medium,
    },
    prefRowValue: {
        fontSize: 15,
        marginRight: wp(2),
        fontFamily: FontPath.Poppins_Medium,
    },
    prefRowRight: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    prefArrow: {
        fontSize: 22,
        marginTop: -2,
    },
    positionModeSheet: {
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        paddingHorizontal: wp(5),
        paddingVertical: hp(2.2),
    },
    positionModeHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: hp(1.4),
    },
    positionModeTitle: {
        fontSize: 18,
        fontFamily: FontPath.Poppins_Medium,
    },
    positionModeClose: {
        fontSize: 26,
        lineHeight: 26,
    },
    positionModeOption: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        marginTop: hp(1.4),
    },
    positionModeRadio: {
        width: wp(8),
        height: wp(8),
        resizeMode: 'contain',
        marginRight: wp(3),
        marginTop: hp(0.3),
    },
    positionModeOptionTitle: {
        fontSize: 16,
        fontFamily: FontPath.Poppins_Medium,
        marginBottom: hp(0.4),
    },
    positionModeOptionDesc: {
        fontSize: 14,
        lineHeight: 22,
    },
    positionModeNote: {
        fontSize: 13,
        lineHeight: 22,
        marginTop: hp(1.8),
    },
    applyAllRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: hp(1.8),
    },
    applyAllIcon: {
        width: wp(7),
        height: wp(7),
        resizeMode: 'contain',
        marginRight: wp(2.5),
    },
    applyAllText: {
        fontSize: 15,
        fontFamily: FontPath.Poppins_Medium,
    },
    positionModeOkBtn: {
        marginTop: hp(2.2),
        backgroundColor: '#F5A623',
        borderRadius: 30,
        paddingVertical: hp(1.5),
        alignItems: 'center',
    },
    positionModeOkText: {
        color: '#1B1B1B',
        fontSize: 20,
        fontFamily: FontPath.Poppins_Medium,
    },
    title: {
        fontSize: 11,
        fontFamily: FontPath.Poppins_Medium,
        color: ColorPath.darkblack,
    },
    Downaero: {
        width: wp(3),
        height: hp(1.5),
        resizeMode: 'contain',
        marginLeft: wp(1.5),
    },
    crossbutton: {
        borderWidth:
            1, borderRadius: 5, paddingVertical:
            hp(0.3), justifyContent: 'center',
        alignItems: 'center', width: wp(23)
    },
    crossbuttonText: {
        fontFamily: FontPath.Poppins_Medium,
        fontSize: 12
    },

    modalContainer: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(0,0,0,0.4)',
    },

    modalContent: {
        paddingVertical: hp(2.5),
        paddingHorizontal: wp(4),
        borderTopLeftRadius: 16,
        borderTopRightRadius: 16,
    },

    titleMargin: {
        fontSize: 18,
        fontFamily: FontPath.Poppins_Medium,
        marginBottom: 16,
    },

    optionContainer: {
        borderWidth: 1,
        borderRadius: 10,
        padding: 12,
        marginBottom: 16,
    },

    optionTitle: {
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 6,
    },

    optionDescription: {
        fontSize: 14,
        lineHeight: 20,
    },

    note: {
        fontSize: 12,
        color: '#888',
        marginTop: 8,
    },

    closeButton: {
        marginTop: hp(2),
        paddingVertical: hp(1.5),
        borderRadius: 8,
        alignItems: 'center',
    },

    closeText: {
        fontSize: 16,
    },
    modalWrapper: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(0,0,0,0.4)',
    },
    modalContainer_2x: {
        padding: 20,
        borderTopLeftRadius: 18,
        borderTopRightRadius: 18,
    },
    title_2x: {
        fontSize: 18,
        fontFamily: FontPath.Poppins_Medium,

        marginBottom: 20,
    },
    leverageControl: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 15,
    },
    controlButtonminus: {
        borderTopLeftRadius: 8,
        borderBottomLeftRadius: 8,
        height: hp(5),
        width: wp(10),
        justifyContent: 'center',
        alignItems: 'center',
    },
    controlButton: {
        height: hp(5),
        width: wp(10),
        justifyContent: 'center',
        alignItems: 'center',
        borderTopRightRadius: 8,
        borderBottomRightRadius: 8,
    },
    controlText: {
        fontSize: 20,
    },
    leverageValue: {
        fontSize: 24,
        fontFamily: FontPath.Poppins_Medium,

    },
    sliderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 16,
        paddingHorizontal: 8,
    },
    sliderLabel: {
        color: ColorPath.lightgray2,
        fontSize: 14,
    },
    activeLeverage: {
        color: ColorPath.lightgreen, // Yellow
        fontFamily: FontPath.Poppins_Medium,

    },
    note_2x: {
        fontSize: 12,
        marginBottom: 6,
    },
    riskWarning: {
        fontSize: 12,
        marginTop: 4,
    },
    confirmButton: {
        backgroundColor: ColorPath.lightgreen,
        paddingVertical: 14,
        borderRadius: 10,
        marginTop: 20,
        alignItems: 'center',
    },
    confirmText: {
        color: '#000',
        fontFamily: FontPath.Poppins_Medium,

        fontSize: 16,
    },
    sliderContainer: {
        marginVertical: 20,
        paddingHorizontal: 20,
    },
    leverageInput: {
        textAlign: 'center',
        fontSize: 16,
        fontFamily: FontPath.Poppins_Medium,

        width: wp(72), height: hp(5),
    }
    ,
    warningText: {
        color: 'orange',
        fontSize: 12,
        marginTop: 10,
    },

    containerPosition: {
    },
    header: {
        flexDirection: "row",
    },
    symbol: {
        fontSize: 16,
        fontWeight: "bold",
        marginRight: 6
    },
    longTag: {
        width: wp(12),
        paddingVertical: hp(0.3),
        borderRadius: 3,
        alignItems: 'center',
        justifyContent: 'center'
    },
    longText: {
        color: ColorPath.white,
        fontSize: 10,
        fontWeight: "bold"
    },
    leverage: {
        fontSize: 12,
        marginVertical: 4
    },
    inputbox_takeProfit_modiFy: {
        width: wp(55),
        paddingHorizontal: wp(3),
        textAlign: 'center',
        height: hp(5),
        borderRadius: 8,
    },
    inputbox_takeProfit_Quantity: {
        width: wp(90),
        paddingHorizontal: wp(3),
        height: hp(5),
        borderRadius: 8,
    },
    inputbox_takeProfit_Roi: {
        width: wp(30),
        paddingHorizontal: wp(3),
        height: hp(5),
        textAlign: 'center',
        borderRadius: 8,
        marginLeft: wp(4)
    },
    infoRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        flexWrap: "wrap",
        marginVertical: 6
    },
    label: {
        fontSize: 12
    },
    value: {
        fontSize: 14,
        marginTop: hp(0.5),
        fontFamily: FontPath.Poppins_Medium,
        marginBottom: hp(1.5)
    },
    yellowValue: {
        // color: "#EFB911",
        fontSize: 14,
        textAlign: "right",
        marginTop: 2
    },
    pnlValue: {
        fontSize: 14,
    },
    buttonRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginTop: hp(2)
    },
    buttonGrey: {
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 6
    },
    buttonOrange: {
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 6
    },
    buttonText: {
        fontSize: 12
    },
    modalViewModiFy: {
        paddingHorizontal: wp(4),
        marginTop: hp(-3),
        borderTopLeftRadius: 15,
        borderTopRightRadius: 15,
        paddingVertical: hp(3.5),
    },
    erasericon: {
        position: 'absolute',
        right: wp(1),
        width: hp(4),
        top: hp(1.5),
        height: hp(2),
        resizeMode: 'contain'
        , tintColor: ColorPath.darkblack
    },
    cancelbutton: {
        backgroundColor: ColorPath.lightgreen,
        borderRadius: 6,
        width: wp(20),
        paddingVertical: wp(1.5),
        alignItems: 'center',
    },
    buttontextCancel: {
        fontSize: 11,
        fontFamily: FontPath.method,
        textAlign: 'center',
    },
    centeredViewmodal: {
        flex: 1,
        justifyContent: 'center',
        paddingHorizontal: wp(4),
        backgroundColor: 'rgba(0,0,0,0.5)',
    },

    noticeBox: {
        alignItems: 'center', marginTop: hp(1)
    },
    lockIcon: {
        fontSize: 16,
        marginTop: hp(0.2), textAlign: 'center',
    },
    noticeText: {
        fontSize: 14,
        marginTop: hp(0.6)
    },
    noticeSubText: {
        fontSize: 13,
        marginTop: hp(0.6),
    },
    modalView_time: {
        borderRadius: 15,
        elevation: 10,
        paddingVertical: hp(2),
        paddingHorizontal: wp(2),
    },
    actionButton: {
        flex: 1,
        paddingVertical: 10,
        alignItems: 'center',
        marginHorizontal: 5,
        borderRadius: 8,
    },

    overlay: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.6)",
        justifyContent: "center",
        alignItems: "center",
    },
    modalContainer_usdt: {
        backgroundColor: "#111",
        padding: 20,
        borderRadius: 10,
        width: "90%",
    },
    title_usdt: {
        fontSize: 18,
        fontWeight: "600",
        color: "#fff",
        marginBottom: 15,
    },
    optionRow: {
        flexDirection: "row",
        marginBottom: 15,
    },
    radioCircle: {
        width: 20,
        height: 20,
        borderRadius: 10,
        borderWidth: 2,
        borderColor: "#777",
        marginRight: 10,
    },
    selectedRadio: {
        borderColor: "#f5a623",
    },
    optionTitle_usdt: {
        color: "#fff",
        fontWeight: "500",
    },
    optionDesc: {
        fontSize: 12,
        color: "#aaa",
        marginTop: 2,
    },
    unitText: {
        color: "#fff",
        fontWeight: "600",
        marginLeft: 8,
    },
    buttonRow_usdt: {
        flexDirection: "row",
        justifyContent: "space-between",
    },
    confirmBtn: {
        backgroundColor: "#f5a623",
        paddingVertical: 10,
        paddingHorizontal: 25,
        borderRadius: 6,
    },
    confirmText_usdt: {
        color: "#000",
        fontWeight: "600",
    },
    cancelBtn: {
        backgroundColor: "#333",
        paddingVertical: 10,
        paddingHorizontal: 25,
        borderRadius: 6,
    },
    cancelText: {
        color: "#fff",
        fontWeight: "600",
    },

    viewShot: {
        position: "absolute",
        top: -9999, // render offscreen for capture
        left: -9999,
        width: 375,  // match desired output size (adjust if needed)
        height: 812,
    },
    card: {
        width: 375,
        height: 812,
        paddingHorizontal: 24,
        paddingTop: 30,
        paddingBottom: 140, // leave space for the bottom referral panel
        justifyContent: "flex-start",
    },
    imageStyle: {
        borderRadius: 24,
        resizeMode: "cover",
    },

    topRow: {
        // logo + user id
        alignItems: "flex-start",
    },
    logo: {
        width: 120,
        height: 36,
        resizeMode: "contain",
    },
    userId: {
        color: "#AFAFAF",
        marginTop: 8,
        fontSize: 14,
    },

    leftColumn: {
        width: "55%",
        paddingTop: 18,
    },
    symbols: {
        color: "#FFFFFF",
        fontSize: 36,
        fontWeight: "800",
    },
    badge: {
        marginTop: 8,
        alignSelf: "flex-start",
        borderRadius: 8,
        paddingHorizontal: 10,
        paddingVertical: 6,
    },
    badgeShort: {
        backgroundColor: "#7C1D1D",
    },
    badgeLong: {
        backgroundColor: "#1C8F66",
    },
    badgeText: {
        color: "#fff",
        fontSize: 14,
        fontWeight: "700",
    },

    subLabel: {
        color: "#AFAFAF",
        marginTop: 20,
        fontSize: 16,
    },

    pnl: {
        fontSize: 56,
        fontWeight: "900",
        marginTop: 8,
    },
    pnlNegative: {
        color: "#FF3B30",
    },
    pnlPositive: {
        color: "#00C46A",
    },

    priceBlock: {
        marginTop: 18,
    },
    priceLabel: {
        color: "#9AA0A6",
        fontSize: 14,
    },
    priceValue: {
        color: "#FFFFFF",
        fontSize: 28,
        fontWeight: "700",
        marginTop: 6,
    },

    // bottom panel
    referralPanel: {
        position: "absolute",
        bottom: 18,
        left: 18,
        right: 18,
        backgroundColor: "#F2F4F6",
        borderRadius: 20,
        paddingVertical: 18,
        paddingHorizontal: 20,
        shadowColor: "#000",
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 3,
        alignItems: "center",
    },
    referralTop: {
        color: "#111",
        fontSize: 14,
    },
    referralCode: {
        marginTop: 8,
        fontSize: 26,
        fontWeight: "900",
        color: "#111",
    },
    qrWrap: {
        position: "absolute",
        right: 18,
        bottom: 18,
    },
    Withdrawbuttons: {
        backgroundColor: ColorPath.lightgreen,
        borderRadius: 25,
        paddingVertical: hp(1.5),
        width: wp(38),
        alignItems: 'center',
    },

    buttontexts: {
        color: ColorPath.darkblack,
        fontFamily: FontPath.Poppins_Medium,
        fontSize: 15,
    },
    iconseacrh: {
        width: wp(20),
        height: hp(10),
        resizeMode: 'contain',
    },
});

export default Futures;
