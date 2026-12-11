// @ts-nocheck
import React, { useState, useEffect, useRef } from 'react';
import { lightweightChartsLib } from '../screens/lightweightChartsLib';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    SafeAreaView,
    StatusBar,
    Image,
    ActivityIndicator,
    ScrollView,
    Modal,
    TouchableWithoutFeedback,
    FlatList,
    TextInput,
    Platform,
    Dimensions,
    KeyboardAvoidingView,
    Alert,
    AppState
} from 'react-native';
import Svg, { Path, Rect, Circle, Polyline, Line } from 'react-native-svg';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';
import axios from 'axios';
import { API_BASE_URL, WS_BASE_URL, formatSymbolPrice, getCurrencySign, apiClient } from '../services/apiService';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const wp = (percent: number) => (percent * SCREEN_WIDTH) / 100;
const hp = (percent: number) => (percent * SCREEN_HEIGHT) / 100;

const ColorPath = {
    lightgreen: '#0ECB81',
    darkgray: '#2B3139',
    white: '#FFFFFF',
    black: '#000000',
    gray: '#848E9C',
    red: '#F6465D',
};

const ImagePath = {
    arrow: null,
};

const memoryStorage: Record<string, string> = {};
const AsyncStorage = {
    getItem: async (key: string) => memoryStorage[key] || null,
    setItem: async (key: string, val: string) => { memoryStorage[key] = val; },
};

const ViewShot = ({ children, style }: any) => <View style={style}>{children}</View>;
const Toast = { show: (msg: string) => Alert.alert('', msg) };
const Clipboard = null;
const Share = { open: async () => { } };
const RNFS = null;
const DateTimePicker = null;

// Binance Colors
const Colors = {
    bg: '#000000',
    surface: '#2B3139',
    textPrimary: '#EAECEF',
    textSecondary: '#848E9C',
    green: '#0ECB81',
    red: '#F6465D',
    yellow: '#FCD535',
    border: '#2B3139',
};

// Lightweight Charts HTML Template
const getChartHtml = (bg, textPrimary, textSecondary, border, isEmbedMode = false, priceDecimal = 2, isINR = false) => {
    const gridColor = bg === '#FFFFFF' ? 'rgba(43, 49, 57, 0.06)' : 'rgba(234, 236, 239, 0.06)'; return `

<!DOCTYPE html>
<html>
<head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <style>
        .legend { position: absolute; left: 12px; top: 12px; z-index: 2; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; font-size: 11px; color: ${textSecondary}; display: flex; flex-direction: column; gap: 4px; pointer-events: none; }
        .legend-item { display: flex; align-items: center; pointer-events: auto; }
        .legend-title { margin-right: 6px; color: ${textPrimary}; font-weight: 600; }
        .legend-val { margin-right: 6px; }
        .legend-btn { margin-left: 6px; cursor: pointer; color: ${textSecondary}; font-size: 14px; font-weight: bold; padding: 2px 6px; background: rgba(0,0,0,0.2); border-radius: 4px; }
        .legend-btn:active { background: rgba(0,0,0,0.5); }
        body, html { margin: 0; padding: 0; background-color: ${bg}; overflow: hidden; width: 100%; min-height: 100%; }
        * { touch-action: none !important; -webkit-user-select: none; user-select: none; }
        * { touch-action: none !important; -webkit-user-select: none; user-select: none; }
        #chart1 { position: absolute; left: 0; right: 0; top: 0; }
        #chart2 { position: absolute; left: 0; right: 0; display: none; border-top: 1px solid ${border}; }
        #chart3 { position: absolute; left: 0; right: 0; display: none; border-top: 1px solid ${border}; }
        #chart4 { position: absolute; left: 0; right: 0; display: none; border-top: 1px solid ${border}; }
        #chartRSI { position: absolute; left: 0; right: 0; display: none; border-top: 1px solid ${border}; }
        #chartMACD { position: absolute; left: 0; right: 0; display: none; border-top: 1px solid ${border}; }
        #chartKDJ { position: absolute; left: 0; right: 0; display: none; border-top: 1px solid ${border}; }
        #chartStochRSI { position: absolute; left: 0; right: 0; display: none; border-top: 1px solid ${border}; }
        #chartATR { position: absolute; left: 0; right: 0; display: none; border-top: 1px solid ${border}; }
    </style>
    <script src="data:text/javascript;base64,${lightweightChartsLib}"></script>
</head>
<body>
    <div id="chart1"></div>
    <div id="chart2"></div>
    <div id="chart3"></div>
    <div id="chart4"></div>
    <div id="chartRSI"></div>
    <div id="chartMACD"></div>
    <div id="chartKDJ"></div>
    <div id="chartStochRSI"></div>
    <div id="chartATR"></div>
    <script>
        const notifyReady = () => {
            if (window.ReactNativeWebView) {
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ready' }));
            } else {
                setTimeout(notifyReady, 100);
            }
        };
        setTimeout(notifyReady, 100);
    </script>
    <script>
        try {
            const commonOptions = {
                autoSize: true,
                layout: { background: { type: 'solid', color: '${bg}' }, textColor: '${textSecondary}' },
                grid: { vertLines: { color: '${gridColor}' }, horzLines: { color: '${gridColor}' } },
                rightPriceScale: { 
                    borderColor: '${border}',
                    autoScale: true,
                    entireTextOnly: false,
                    alignLabels: true,
                    scaleMargins: {
                        top: 0.1,
                        bottom: 0.1,
                    },
                },
                crosshair: { mode: LightweightCharts.CrosshairMode.Normal },
                localization: {
                    priceFormatter: function(price) {
                        if (price == null || isNaN(price)) return price;
                        var parts = Number(price).toFixed(${priceDecimal}).split('.');
                        if (${isINR}) {
                            var intPart = parts[0];
                            var lastThree = intPart.slice(-3);
                            var rest = intPart.slice(0, -3);
                            parts[0] = rest ? rest.replace(/\\B(?=(\\d{2})+(?!\\d))/g, ",") + ',' + lastThree : lastThree;
                        } else {
                            parts[0] = parts[0].replace(/\\B(?=(\\d{3})+(?!\\d))/g, ",");
                        }
                        return parts.join('.');
                    }
                },
                handleScroll: {
                    mouseWheel: false,
                    pressedMouseMove: false,
                    horzTouchDrag: true,
                    vertTouchDrag: true
                },
                handleScale: {
                    axisPressedMouseMove: { price: true, time: true },
                    axisDoubleClickReset: { price: true, time: true },
                    mouseWheel: false,
                    pinch: true
                }
            };

            const chart1 = LightweightCharts.createChart(document.getElementById('chart1'), {
                ...commonOptions,
                handleScroll: {
                    mouseWheel: false,
                    pressedMouseMove: false,
                    horzTouchDrag: true,
                    vertTouchDrag: true
                },
                timeScale: { 
                    visible: true, 
                    rightOffset: 6, 
                    barSpacing: 12,
                    shiftVisibleRangeOnNewBar: true,
                    timeVisible: true,
                    secondsVisible: false,
                    borderColor: '${Colors.border}'
                }
            });

            const chart2 = LightweightCharts.createChart(document.getElementById('chart2'), {
                ...commonOptions, timeScale: { visible: false, rightOffset: 6, barSpacing: 12, shiftVisibleRangeOnNewBar: true }
            });

            const chart3 = LightweightCharts.createChart(document.getElementById('chart3'), {
                ...commonOptions, timeScale: { visible: false, rightOffset: 6, barSpacing: 12, shiftVisibleRangeOnNewBar: true }
            });

            const chart4 = LightweightCharts.createChart(document.getElementById('chart4'), {
                ...commonOptions, timeScale: { visible: false, borderColor: '${Colors.border}', rightOffset: 6, barSpacing: 12, shiftVisibleRangeOnNewBar: true }
            });
            const chartRSI = LightweightCharts.createChart(document.getElementById('chartRSI'), {
                ...commonOptions, timeScale: { visible: false, borderColor: '${Colors.border}', rightOffset: 6, barSpacing: 12, shiftVisibleRangeOnNewBar: true }
            });
            const chartMACD = LightweightCharts.createChart(document.getElementById('chartMACD'), {
                ...commonOptions, timeScale: { visible: false, borderColor: '${Colors.border}', rightOffset: 6, barSpacing: 12, shiftVisibleRangeOnNewBar: true }
            });
            const chartKDJ = LightweightCharts.createChart(document.getElementById('chartKDJ'), {
                ...commonOptions, timeScale: { visible: false, borderColor: '${Colors.border}', rightOffset: 6, barSpacing: 12, shiftVisibleRangeOnNewBar: true }
            });
            const chartStochRSI = LightweightCharts.createChart(document.getElementById('chartStochRSI'), {
                ...commonOptions, timeScale: { visible: false, borderColor: '${Colors.border}', rightOffset: 6, barSpacing: 12, shiftVisibleRangeOnNewBar: true }
            });
            const chartATR = LightweightCharts.createChart(document.getElementById('chartATR'), {
                ...commonOptions, timeScale: { visible: false, borderColor: '${Colors.border}', rightOffset: 6, barSpacing: 12, shiftVisibleRangeOnNewBar: true }
            });

            const allSubCharts = [chart2, chart3, chart4, chartRSI, chartMACD, chartKDJ, chartStochRSI, chartATR];
            const allSubPaneIds = ['chart2', 'chart3', 'chart4', 'chartRSI', 'chartMACD', 'chartKDJ', 'chartStochRSI', 'chartATR'];

            // Binance style: if sub-panes are active, only the LAST active sub-pane shows time axis; if no sub-panes, chart1 shows time axis
            function updateTimeScaleVisibility() {
                var activePanes = allSubPaneIds.filter(function(id) {
                    return document.getElementById(id).style.display !== 'none';
                });
                allSubCharts.forEach(function(c, i) {
                    var isLast = (allSubPaneIds[i] === activePanes[activePanes.length - 1]);
                    try { c.timeScale().applyOptions({ visible: isLast, borderColor: '${Colors.border}' }); } catch(e) {}
                });
                // When no sub-panes are active, chart1 shows time axis; otherwise sub-pane shows it
                try { chart1.timeScale().applyOptions({ visible: activePanes.length === 0, borderColor: '${Colors.border}' }); } catch(e) {}
            }

            let isSyncing = false;

            var SUB_PANE_H = 100; // height in px for each sub-pane

            // Recalculate and apply heights for all chart panes
            function resizeAllCharts() {
                var totalH = window.innerHeight || document.documentElement.clientHeight || 600;
                var totalW = window.innerWidth || document.documentElement.clientWidth || 400;
                var paneIds = ['chart2', 'chart3', 'chart4', 'chartRSI', 'chartMACD', 'chartKDJ', 'chartStochRSI', 'chartATR'];
                var paneCharts = [chart2, chart3, chart4, chartRSI, chartMACD, chartKDJ, chartStochRSI, chartATR];
                var activePanes = paneIds.filter(function(id) {
                    return document.getElementById(id).style.display !== 'none';
                });
                
                var mainH = totalH;
                var subH = 0;
                
                if (activePanes.length > 0) {
                    if (activePanes.length === 1) {
                        subH = Math.max(100, Math.floor(totalH * 0.25));
                        mainH = totalH - subH;
                    } else {
                        // 2 or more sub-panes: assign each sub-pane 135px and ensure totalH accommodates them properly
                        subH = 135;
                        var minMain = 380;
                        if (totalH < minMain + activePanes.length * subH) {
                            totalH = minMain + activePanes.length * subH;
                        }
                        mainH = totalH - (subH * activePanes.length);
                    }
                }
                
                document.body.style.height = totalH + 'px';
                SUB_PANE_H = subH;

                var currentLogical = null;
                try { currentLogical = chart1.timeScale().getVisibleLogicalRange(); } catch(e) {}

                // Position and resize chart1
                document.getElementById('chart1').style.top = '0px';
                document.getElementById('chart1').style.height = mainH + 'px';
                try { chart1.resize(totalW, mainH); } catch(e) {}

                // Position and resize sub-panes
                var offset = mainH;
                
                for (var i = 0; i < paneIds.length; i++) {
                    var el = document.getElementById(paneIds[i]);
                    if (el.style.display !== 'none') {
                        el.style.top = offset + 'px';
                        el.style.height = subH + 'px';
                        try {
                            paneCharts[i].resize(totalW, subH);
                        } catch(e) {}
                        offset += subH;
                    }
                }
                
                // Securely restore the exact visual position across all charts
                try {
                    if (currentLogical) {
                        isSyncing = true;
                        chart1.timeScale().setVisibleLogicalRange(currentLogical);
                        paneCharts.forEach(function(c) {
                            var paneEl = document.getElementById(paneIds[paneCharts.indexOf(c)]);
                            if (paneEl && paneEl.style.display !== 'none') {
                                try { c.timeScale().setVisibleLogicalRange(currentLogical); } catch(e) {}
                            }
                        });
                        isSyncing = false;
                    }
                } catch(e) {}

                // Update which pane shows time axis (only last)
                updateTimeScaleVisibility();
            }

            // Helper: show or hide a sub-chart pane
            function setPaneVisible(el, chart, visible) {
                el.style.display = visible ? 'block' : 'none';
                requestAnimationFrame(function() {
                    resizeAllCharts();
                });
            }

            // Listen for resize events when WebView height updates dynamically
            window.addEventListener('resize', function() {
                resizeAllCharts();
            });


            let isLoadingMore = false;
            let noMoreData = false;

            const syncScale = (source, targets) => {
                source.timeScale().subscribeVisibleLogicalRangeChange(range => {
                    if (isSyncing || !range) return;
                    isSyncing = true;
                    targets.forEach(t => t.timeScale().setVisibleLogicalRange(range));
                    isSyncing = false;
                    
                    if (range.from < 80 && !isLoadingMore && !noMoreData) {
                        isLoadingMore = true;
                        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'loadMore' }));
                    }
                });
            };
            
            const allCharts = [chart1, chart2, chart3, chart4, chartRSI, chartMACD, chartKDJ, chartStochRSI, chartATR];
            const targets = allCharts.filter(c => c !== chart1);
            syncScale(chart1, targets);

            // Prevent parent ScrollView from intercepting vertical drag on right price scale
            var isScaleDragging = false;
            document.addEventListener('touchstart', function(e) {
                var touch = e.touches && e.touches[0];
                if (!touch) return;
                var totalW = window.innerWidth || document.documentElement.clientWidth || 400;
                isScaleDragging = (touch.clientX > totalW - 75);
            }, { passive: true });

            document.addEventListener('touchmove', function(e) {
                if (isScaleDragging) {
                    if (e.cancelable) {
                        e.preventDefault();
                    }
                }
            }, { passive: false });

            // Double-tap on right price scale to reset to autoscale
            var lastScaleTap = 0;
            document.addEventListener('touchend', function(e) {
                isScaleDragging = false;
                var touch = e.changedTouches && e.changedTouches[0];
                if (!touch) return;
                var totalW = window.innerWidth || document.documentElement.clientWidth || 400;
                if (touch.clientX > totalW - 75) {
                    var now = Date.now();
                    if (now - lastScaleTap < 300) {
                        try {
                            chart1.priceScale('right').applyOptions({ autoScale: true });
                        } catch(err) {}
                    }
                    lastScaleTap = now;
                }
            }, { passive: true });

            document.addEventListener('touchcancel', function(e) {
                isScaleDragging = false;
            }, { passive: true });

            window.removeIndicator = function(name) {
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'removeIndicator', indicator: name }));
            };

            
            
        
            function createLegend(chartId) {
                var container = document.getElementById(chartId);
                var legend = document.createElement('div');
                legend.className = 'legend';
                container.appendChild(legend);
                return legend;
            }
            const symbolLegend = createLegend('chart1');
            const legend1 = createLegend('chart1');


            legend1.style.top = '48px'; // move below symbol legend
            const legend2 = createLegend('chart2');
            const legendRSI = createLegend('chartRSI');
            const legendMACD = createLegend('chartMACD');
            const legend3 = createLegend('chart3'); // WR
            const legend4 = createLegend('chart4'); // OBV
            const legendKDJ = createLegend('chartKDJ');
            const legendStochRSI = createLegend('chartStochRSI');
            const legendATR = createLegend('chartATR');
            
            let currentSymbol = 'BTC/USDT';
            let currentInterval = '1s';
            let currentTextPrimary = '${textPrimary}';
            let crosshairCandle = null;
            let activeInds = ["Simple Moving Average", "Volume"];
            let latestBB = null;
            let latestEMAs = [];
            let latestSMAs = [];
            let latestRSI6 = null;
            let latestRSI14 = null;
            let latestRSI24 = null;
            let latestMACD = null;
            let latestVol = null;
            let latestVolMA5 = null;
            let latestVolMA10 = null;
            let currentVolSettings = { longStyle: 'Solid', shortStyle: 'Solid', ma1Enabled: true, ma1Period: 5, ma1Width: 1, ma2Enabled: true, ma2Period: 10, ma2Width: 1 };
            let prevVBtc = null;
            let prevVUsdt = null;
            let latestKDJ = null;
            let latestOBV = null;
            let latestStochRSI = null;
            let latestATR = null;
            let latestWR = null;
            
            // Full data arrays for crosshair lookup
            let currentRsiData6 = [];
            let currentRsiData14 = [];
            let currentRsiData24 = [];
            let currentMacdData = [];
            let currentKdjData = [];
            let currentStochRsiData = [];
            let currentAtrData = [];
            let currentWrData = [];
            let currentVolVMA5Data = [];
            let currentVolVMA10Data = [];
            let currentObvData = [];
            
            let currentSarData = { bull: [], bear: [] };
            let currentAvlData = [];
            let currentSuperData = { up: [], down: [] };
            let currentSuperSettings = { atrLength: 10, factor: 3, upEnabled: true, upWidth: 2, upColor: '#0ECB81', downEnabled: true, downWidth: 2, downColor: '#F6465D' };
            let currentMacdSettings = { fast: 12, slow: 26, signal: 9, difEnabled: true, difWidth: 1, difColor: '#FCD535', deaEnabled: true, deaWidth: 1, deaColor: '#C056B9', macdEnabled: true, longGrowStyle: 'Hollow', longGrowColor: '#0ECB81', longFallStyle: 'Solid', longFallColor: '#0ECB81', shortGrowStyle: 'Hollow', shortGrowColor: '#F6465D', shortFallStyle: 'Solid', shortFallColor: '#F6465D' };
            let currentBollSettings = { period: 20, multiplier: 2, width: 1, upperColor: '#FCD535', midColor: '#C056B9', lowerColor: '#8A2BE2' };
            let currentRsiSettings = { period6: 6, width6: 1, color6: '#FCD535', period: 14, width14: 1, color14: '#C056B9', period24: 24, width24: 1, color24: '#0ECB81' };
            let currentKdjSettings = { n: 9, m1: 3, m2: 3, kWidth: 1, kColor: '#FCD535', dWidth: 1, dColor: '#0ECB81', jWidth: 1, jColor: '#C056B9' };
            let currentSarSettings = { step: 0.02, max: 0.2, width: 2, bullColor: '#0ECB81', bearColor: '#F6465D' };
            let currentWrSettings = { period: 14, width: 1, color: '#FCD535' };
            let currentObvSettings = { maEnabled: false, maPeriod: 7, emaEnabled: false, emaPeriod: 7, obvWidth: 1, obvColor: '#FCD535' };
            let currentAtrSettings = { period: 14, width: 1, color: '#FCD535' };
            let currentStochRsiSettings = { lengthRSI: 14, lengthStoch: 14, smoothK: 3, smoothD: 3, kEnabled: true, dEnabled: true, kWidth: 1, kColor: '#FCD535', dWidth: 1, dColor: '#C056B9' };
            let currentAvlSettings = { width: 1, color: '#FF9800' };
            let currentMASettings = [{enabled:true,period:7,width:1,color:'#FCD535'},{enabled:true,period:25,width:1,color:'#C056B9'},{enabled:true,period:99,width:1,color:'#0ECB81'},{enabled:false,period:5,width:1,color:'#3375FF'},{enabled:false,period:10,width:1,color:'#FF6838'},{enabled:false,period:20,width:1,color:'#00C7D8'},{enabled:false,period:50,width:1,color:'#8B5CF6'},{enabled:false,period:100,width:1,color:'#F97316'},{enabled:false,period:200,width:1,color:'#10B981'},{enabled:false,period:30,width:1,color:'#EF4444'}];
            let currentEMASettings = [{enabled:true,period:7,width:1,color:'#FCD535'},{enabled:true,period:20,width:1,color:'#C056B9'},{enabled:true,period:99,width:1,color:'#0ECB81'},{enabled:false,period:5,width:1,color:'#3375FF'},{enabled:false,period:10,width:1,color:'#FF6838'},{enabled:false,period:30,width:1,color:'#00C7D8'},{enabled:false,period:50,width:1,color:'#8B5CF6'},{enabled:false,period:100,width:1,color:'#F97316'},{enabled:false,period:200,width:1,color:'#10B981'},{enabled:false,period:14,width:1,color:'#EF4444'}];
            let showSMAActive = true;
            let showEMAActive = false;
            
            const formatPriceStr = (val) => {
                if (val == null || isNaN(val)) return val;
                var parts = Number(val).toFixed(window.currentPriceDecimal || ${priceDecimal}).split('.');
                if (window.isCurrentINR || ${isINR}) {
                    var intPart = parts[0];
                    var lastThree = intPart.slice(-3);
                    var rest = intPart.slice(0, -3);
                    parts[0] = rest ? rest.replace(/\\B(?=(\\d{2})+(?!\\d))/g, ",") + ',' + lastThree : lastThree;
                } else {
                    parts[0] = parts[0].replace(/\\B(?=(\\d{3})+(?!\\d))/g, ",");
                }
                return parts.join('.');
            };

            function renderLegends() {
                // Render Symbol Legend
                const targetCandle = crosshairCandle || (currentCandleData.length > 0 ? currentCandleData[currentCandleData.length - 1] : null);
                if (targetCandle) {
                    const chg = targetCandle.close - targetCandle.open;
                    const pct = (chg / targetCandle.open) * 100;
                    const c = chg >= 0 ? '#0ECB81' : '#F6465D';
                    const sign = chg >= 0 ? '+' : '';
                    symbolLegend.innerHTML = '<div style="font-size:12px; font-weight:bold; color:' + currentTextPrimary + '; margin-bottom:2px;">' + currentSymbol + ' · ' + currentInterval + '</div><div style="font-size:12px; color:' + c + ';">' + formatPriceStr(targetCandle.close) + ' <span style="margin-left:4px;">' + sign + formatPriceStr(chg) + ' (' + sign + pct.toFixed(2) + '%)</span></div>';
                }

                // Render Chart 1 Legends (Overlays)
                let html1 = '';
                if (activeInds.includes("Simple Moving Average")) {
                    html1 += '<div class="legend-item" style="gap:8px; flex-wrap:wrap; max-width:85%;">';
                    latestSMAs.forEach(sma => {
                        html1 += '<span class="legend-val" style="color: ' + sma.color + '">MA(' + sma.period + '): ' + formatPriceStr(sma.value) + '</span>';
                    });
                    html1 += '</div>';
                }
                if (activeInds.includes("Exponential Moving Average")) {
                    html1 += '<div class="legend-item" style="gap:8px; flex-wrap:wrap; max-width:85%;">';
                    latestEMAs.forEach(ema => {
                        html1 += '<span class="legend-val" style="color: ' + ema.color + '">EMA(' + ema.period + '): ' + formatPriceStr(ema.value) + '</span>';
                    });
                    html1 += '</div>';
                }
                if (activeInds.includes("Bollinger Bands") && latestBB) {
                    html1 += '<div class="legend-item" style="gap:6px;"><span class="legend-title" style="color: #FCD535">BOLL(20, 2)</span> <span class="legend-val" style="color: #FCD535">UP: ' + formatPriceStr(latestBB.upper) + '</span> <span class="legend-val" style="color: #C056B9">MB: ' + formatPriceStr(latestBB.middle) + '</span> <span class="legend-val" style="color: #8A2BE2">DN: ' + formatPriceStr(latestBB.lower) + '</span></div>';
                }
                if (activeInds.includes("SAR")) {
                    let targetSAR = null;
                    const timeToFind = targetCandle ? targetCandle.time : 0;
                    const bullMatch = currentSarData.bull.find(d => d.time === timeToFind);
                    if (bullMatch) targetSAR = bullMatch.value;
                    else {
                        const bearMatch = currentSarData.bear.find(d => d.time === timeToFind);
                        if (bearMatch) targetSAR = bearMatch.value;
                    }
                    if (!targetSAR && (currentSarData.bull.length > 0 || currentSarData.bear.length > 0)) {
                        const lastBull = currentSarData.bull.length > 0 ? currentSarData.bull[currentSarData.bull.length - 1] : {time: 0, value: null};
                        const lastBear = currentSarData.bear.length > 0 ? currentSarData.bear[currentSarData.bear.length - 1] : {time: 0, value: null};
                        targetSAR = lastBull.time > lastBear.time ? lastBull.value : lastBear.value;
                    }
                    if (targetSAR) {
                        html1 += '<div class="legend-item"><span class="legend-title" style="color: #FCD535">SAR(0.02, 0.2)</span> <span class="legend-val" style="color: #FCD535">' + formatPriceStr(targetSAR) + '</span></div>';
                    }
                }
                if (activeInds.includes("AVL")) {
                    let targetAVL = null;
                    const timeToFind = targetCandle ? targetCandle.time : 0;
                    const match = currentAvlData.find(d => d.time === timeToFind);
                    if (match) targetAVL = match.value;
                    else if (currentAvlData.length > 0) targetAVL = currentAvlData[currentAvlData.length - 1].value;
                    
                    if (targetAVL) {
                        html1 += '<div class="legend-item"><span class="legend-title" style="color: #FF9800">AVL</span> <span class="legend-val" style="color: #FF9800">' + formatPriceStr(targetAVL) + '</span></div>';
                    }
                }
                if (activeInds.includes("SUPER")) {
                    let targetSuper = null;
                    let targetColor = '#0ECB81';
                    const timeToFind = targetCandle ? targetCandle.time : 0;
                    
                    const upMatch = currentSuperData.up.find(d => d.time === timeToFind);
                    if (upMatch) {
                        targetSuper = upMatch.value;
                        targetColor = '#0ECB81';
                    } else {
                        const downMatch = currentSuperData.down.find(d => d.time === timeToFind);
                        if (downMatch) {
                            targetSuper = downMatch.value;
                            targetColor = '#F6465D';
                        }
                    }
                    
                    if (!targetSuper && (currentSuperData.up.length > 0 || currentSuperData.down.length > 0)) {
                        const lastUp = currentSuperData.up.length > 0 ? currentSuperData.up[currentSuperData.up.length - 1] : {time: 0, value: null};
                        const lastDown = currentSuperData.down.length > 0 ? currentSuperData.down[currentSuperData.down.length - 1] : {time: 0, value: null};
                        if (lastUp.time > lastDown.time) {
                            targetSuper = lastUp.value;
                            targetColor = '#0ECB81';
                        } else {
                            targetSuper = lastDown.value;
                            targetColor = '#F6465D';
                        }
                    }
                    
                    if (targetSuper) {
                        html1 += '<div class="legend-item"><span class="legend-title" style="color: ' + targetColor + '">SUPERTREND(' + currentSuperSettings.period + ',' + currentSuperSettings.multiplier + ')</span> <span class="legend-val" style="color: ' + targetColor + '">' + formatPriceStr(targetSuper) + '</span></div>';
                    }
                }
                legend1.innerHTML = html1;

                // Render RSI Legend
                if (activeInds.includes("Relative Strength Index")) {
                    const timeToFind = targetCandle ? targetCandle.time : 0;
                    const rsi6Match = currentRsiData6.find(d => d.time === timeToFind) || latestRSI6;
                    const rsi14Match = currentRsiData14.find(d => d.time === timeToFind) || latestRSI14;
                    const rsi24Match = currentRsiData24.find(d => d.time === timeToFind) || latestRSI24;
                    if (rsi6Match && rsi14Match && rsi24Match) {
                        legendRSI.innerHTML = '<div class="legend-item"><span class="legend-val" style="color:#FCD535">RSI(6): ' + rsi6Match.value.toFixed(2) + '</span> <span class="legend-val" style="color:#C056B9">RSI(14): ' + rsi14Match.value.toFixed(2) + '</span> <span class="legend-val" style="color:#0ECB81">RSI(24): ' + rsi24Match.value.toFixed(2) + '</span></div>';
                    } else {
                        legendRSI.innerHTML = '';
                    }
                } else {
                    legendRSI.innerHTML = '';
                }

                // Render MACD Legend
                if (activeInds.includes("MACD")) {
                    const timeToFind = targetCandle ? targetCandle.time : 0;
                    const macdMatch = currentMacdData.find(d => d.time === timeToFind) || latestMACD;
                    if (macdMatch) {
                        const ms = currentMacdSettings;
                        let isUp = macdMatch.histogram >= 0;
                        let isGrow = isUp ? (macdMatch.histogram >= macdMatch.prevHistogram) : (macdMatch.histogram <= macdMatch.prevHistogram);
                        let histColor = isUp ? (isGrow ? ms.longGrowColor : ms.longFallColor) : (isGrow ? ms.shortGrowColor : ms.shortFallColor);
                        
                        let html = '<div class="legend-item"><span class="legend-title" style="color: #848E9C">MACD ('+ms.fast+', '+ms.slow+', '+ms.signal+')</span> ';
                        if (ms.difEnabled) html += '<span class="legend-val" style="color:'+ms.difColor+'">DIF: ' + macdMatch.macd.toFixed(2) + '</span> ';
                        if (ms.deaEnabled) html += '<span class="legend-val" style="color:'+ms.deaColor+'">DEA: ' + macdMatch.signal.toFixed(2) + '</span> ';
                        if (ms.macdEnabled) html += '<span class="legend-val" style="color:' + histColor + '">MACD: ' + macdMatch.histogram.toFixed(2) + '</span>';
                        html += '</div>';
                        legendMACD.innerHTML = html;
                    } else {
                        legendMACD.innerHTML = '';
                    }
                } else {
                    legendMACD.innerHTML = '';
                }

                // Render Volume Legend (Binance style: crosshair candle ke time ki volume dikhao)
                if (activeInds.includes('Volume') || currentVolumeData.length > 0) {
                    const timeToFind = targetCandle ? targetCandle.time : 0;
                    const volMatch = currentVolumeData.find(d => d.time === timeToFind);
                    const volToShow = volMatch || latestVol;
                    
                    if (volToShow) {
                        let vBtc = volToShow.value;
                        let vUsdt = volToShow.turnover || 0;

                        if (vBtc === 0 && prevVBtc !== null) vBtc = prevVBtc;
                        else if (vBtc !== 0) prevVBtc = vBtc;
                        if (vUsdt === 0 && prevVUsdt !== null) vUsdt = prevVUsdt;
                        else if (vUsdt !== 0) prevVUsdt = vUsdt;

                        // Vol bar color: green if close>=open, red otherwise
                        let volColor = '#848E9C';
                        if (targetCandle) {
                            volColor = targetCandle.close >= targetCandle.open ? '#0ECB81' : '#F6465D';
                        }

                        let formatVol = (v) => {
                            if (v == null || isNaN(v)) return '0';
                            v = Math.abs(v);
                            if (v >= 1000000000) return (v/1000000000).toFixed(3).replace(/\.?0+$/, '') + 'B';
                            if (v >= 1000000) return (v/1000000).toFixed(3).replace(/\.?0+$/, '') + 'M';
                            if (v >= 1000) return (v/1000).toFixed(2).replace(/\.?0+$/, '') + 'K';
                            if (v >= 1) return v.toFixed(2).replace(/\.?0+$/, '');
                            return v.toFixed(4).replace(/\.?0+$/, '');
                        };

                        // VOL MA crosshair lookup
                        let ma5Val = null, ma10Val = null;
                        if (currentVolSettings.ma1Enabled && currentVolVMA5Data && currentVolVMA5Data.length > 0) {
                            const m5 = currentVolVMA5Data.find(d => d.time === timeToFind) || currentVolVMA5Data[currentVolVMA5Data.length - 1];
                            if (m5) ma5Val = m5.value;
                        }
                        if (currentVolSettings.ma2Enabled && currentVolVMA10Data && currentVolVMA10Data.length > 0) {
                            const m10 = currentVolVMA10Data.find(d => d.time === timeToFind) || currentVolVMA10Data[currentVolVMA10Data.length - 1];
                            if (m10) ma10Val = m10.value;
                        }

                        let ma5Span = ma5Val != null ? '<span class="legend-val" style="color:#FCD535;font-size:10px">MAVOL(' + currentVolSettings.ma1Period + '): ' + formatVol(ma5Val) + '</span> ' : '';
                        let ma10Span = ma10Val != null ? '<span class="legend-val" style="color:#C056B9;font-size:10px">MAVOL(' + currentVolSettings.ma2Period + '): ' + formatVol(ma10Val) + '</span>' : '';

                        legend2.innerHTML = '<div class="legend-item" style="gap:8px; flex-wrap:wrap; max-width:90%;">'
                            + '<span class="legend-val" style="color:' + volColor + ';font-size:10px">Vol: ' + formatVol(vBtc) + '</span> '
                            + (vUsdt > 0 ? '<span class="legend-val" style="color:#848E9C;font-size:10px">Vol(USDT): ' + formatVol(vUsdt) + '</span> ' : '')
                            + ma5Span + ma10Span
                            + '</div>';
                    }
                }

                // Render KDJ Legend
                if (activeInds.includes("KDJ")) {
                    const timeToFind = targetCandle ? targetCandle.time : 0;
                    const kdjMatch = currentKdjData.find(d => d.time === timeToFind) || latestKDJ;
                    if (kdjMatch) {
                        legendKDJ.innerHTML = '<div class="legend-item"><span class="legend-title" style="color: #848E9C">KDJ ('+(currentKdjSettings.n||9)+', '+(currentKdjSettings.m1||3)+', '+(currentKdjSettings.m2||3)+')</span> <span class="legend-val" style="color:#FCD535">K: ' + kdjMatch.k.toFixed(2) + '</span> <span class="legend-val" style="color:#C056B9">D: ' + kdjMatch.d.toFixed(2) + '</span> <span class="legend-val" style="color:#0ECB81">J: ' + kdjMatch.j.toFixed(2) + '</span></div>';
                    } else {
                        legendKDJ.innerHTML = '';
                    }
                } else {
                    legendKDJ.innerHTML = '';
                }

                // Render StochRSI Legend
                if (activeInds.includes("StochRSI")) {
                    const timeToFind = targetCandle ? targetCandle.time : 0;
                    const stochMatch = currentStochRsiData.find(d => d.time === timeToFind) || latestStochRSI;
                    if (stochMatch) {
                        const stochSet = typeof currentStochRsiSettings !== 'undefined' ? currentStochRsiSettings : { lengthRSI: 14, lengthStoch: 14, smoothK: 3, smoothD: 3 };
                        legendStochRSI.innerHTML = '<div class="legend-item"><span class="legend-title" style="color: #848E9C">StochRSI ('+stochSet.lengthRSI+', '+stochSet.lengthStoch+', '+stochSet.smoothK+', '+stochSet.smoothD+')</span> <span class="legend-val" style="color:#FCD535">STOCHRSI: ' + stochMatch.k.toFixed(2) + '</span> <span class="legend-val" style="color:#C056B9">MASTOCHRSI: ' + stochMatch.d.toFixed(2) + '</span></div>';
                    } else {
                        legendStochRSI.innerHTML = '';
                    }
                } else {
                    legendStochRSI.innerHTML = '';
                }

                // Render OBV Legend
                if (activeInds.includes("OBV")) {
                    const timeToFind = targetCandle ? targetCandle.time : 0;
                    const obvMatch = currentObvData.find(d => d.time === timeToFind) || latestOBV;
                    if (obvMatch) {
                        legend4.innerHTML = '<div class="legend-item"><span class="legend-title" style="color: #848E9C">OBV</span> <span class="legend-val" style="color:#FCD535">' + obvMatch.value.toFixed(2) + '</span></div>';
                    } else {
                        legend4.innerHTML = '';
                    }
                } else {
                    legend4.innerHTML = '';
                }

                // Render ATR Legend
                if (activeInds.includes("ATR")) {
                    const timeToFind = targetCandle ? targetCandle.time : 0;
                    const atrMatch = currentAtrData.find(d => d.time === timeToFind) || latestATR;
                    if (atrMatch) {
                        legendATR.innerHTML = '<div class="legend-item"><span class="legend-title" style="color: #848E9C">ATR('+(currentAtrSettings?currentAtrSettings.period:14)+')</span> <span class="legend-val" style="color:#FCD535">' + atrMatch.value.toFixed(2) + '</span></div>';
                    } else {
                        legendATR.innerHTML = '';
                    }
                } else {
                    legendATR.innerHTML = '';
                }

                // Render WR Legend
                if (activeInds.includes("WmR")) {
                    const timeToFind = targetCandle ? targetCandle.time : 0;
                    const wrMatch = currentWrData.find(d => d.time === timeToFind) || latestWR;
                    if (wrMatch) {
                        legend3.innerHTML = '<div class="legend-item"><span class="legend-title" style="color: #848E9C">Wm %R('+(currentWrSettings?currentWrSettings.period:14)+')</span> <span class="legend-val" style="color:#FCD535">' + wrMatch.value.toFixed(2) + '</span></div>';
                    } else {
                        legend3.innerHTML = '';
                    }
                } else {
                    legend3.innerHTML = '';
                }

            }
            allCharts.forEach(c => {
                c.subscribeCrosshairMove(param => {
                    if (param.time) {
                        crosshairCandle = currentCandleData.find(d => d.time === param.time) || null;
                    } else {
                        crosshairCandle = null;
                        allCharts.forEach(ch => { if(ch !== c) ch.clearCrosshairPosition(); });
                    }
                    renderLegends();
                });
            });

            let candleSeries = null;
            let currentChartType = 'Candles';

            window.currentPriceDecimal = window.currentPriceDecimal || ${priceDecimal};
            
            function createMainSeries(type) {
                if (candleSeries) {
                    chart1.removeSeries(candleSeries);
                }
                const up = '${'#2edbad'}';
                const down = '${Colors.red}';
                
                const seriesOptions = {
                    priceFormat: {
                        type: 'custom',
                        minMove: 1 / Math.pow(10, window.currentPriceDecimal || 2),
                        formatter: function(val) {
                            if (val == null || isNaN(val)) return '';
                            var parts = Number(val).toFixed(window.currentPriceDecimal || 2).split('.');
                            if (window.isCurrentINR || ${isINR}) {
                                var intPart = parts[0];
                                var lastThree = intPart.slice(-3);
                                var rest = intPart.slice(0, -3);
                                parts[0] = rest ? rest.replace(/\\B(?=(\\d{2})+(?!\\d))/g, ",") + ',' + lastThree : lastThree;
                            } else {
                                parts[0] = parts[0].replace(/\\B(?=(\\d{3})+(?!\\d))/g, ",");
                            }
                            return parts.join('.');
                        }
                    },
                    autoscaleInfoProvider: (original) => {
                        const res = original();
                        if (res !== null && res.priceRange) {
                            const range = res.priceRange.maxValue - res.priceRange.minValue;
                            const currentMinMove = 1 / Math.pow(10, window.currentPriceDecimal || 2);
                            const minRange = 40 * currentMinMove; 
                            if (range < minRange) {
                                const mid = (res.priceRange.maxValue + res.priceRange.minValue) / 2;
                                return {
                                    priceRange: {
                                        minValue: mid - minRange / 2,
                                        maxValue: mid + minRange / 2
                                    },
                                    margins: res.margins
                                };
                            }
                        }
                        return res;
                    }
                };
                
                if (type === 'Bars' || type === 'HLC bars' || type === 'High-low') {
                    candleSeries = chart1.addBarSeries({ upColor: up, downColor: down, ...seriesOptions });
                } else if (type === 'Line') {
                    candleSeries = chart1.addLineSeries({ color: up, ...seriesOptions });
                } else if (type === 'Line with markers') {
                    candleSeries = chart1.addLineSeries({ color: up, pointMarkersVisible: true, ...seriesOptions });
                } else if (type === 'Step line') {
                    candleSeries = chart1.addLineSeries({ color: up, lineType: 1, ...seriesOptions });
                } else if (type === 'Area' || type === 'HLC area') {
                    candleSeries = chart1.addAreaSeries({ lineColor: up, topColor: 'rgba(38, 166, 154, 0.56)', bottomColor: 'rgba(38, 166, 154, 0.04)', ...seriesOptions });
                } else if (type === 'Baseline') {
                    candleSeries = chart1.addBaselineSeries({ baseValue: { type: 'price', price: currentCandleData.length > 0 ? currentCandleData[0].close : 0 }, topLineColor: up, bottomLineColor: down, ...seriesOptions });
                } else if (type === 'Columns') {
                    candleSeries = chart1.addHistogramSeries({ color: up, ...seriesOptions });
                } else if (type === 'Hollow candles') {
                    candleSeries = chart1.addCandlestickSeries({ upColor: 'transparent', downColor: down, borderUpColor: up, borderDownColor: down, wickUpColor: up, wickDownColor: down, ...seriesOptions });
                } else {
                    candleSeries = chart1.addCandlestickSeries({ upColor: up, downColor: down, borderVisible: false, wickUpColor: up, wickDownColor: down, ...seriesOptions });
                }
            }

            function formatData(data, type) {
                if (['Line', 'Line with markers', 'Step line', 'Area', 'HLC area', 'Baseline'].includes(type)) {
                    return data.map(d => ({ time: d.time, value: d.close }));
                } else if (type === 'Columns') {
                    return data.map(d => ({ time: d.time, value: d.close, color: d.close >= d.open ? '${Colors.green}' : '${Colors.red}' }));
                } else if (type === 'Heikin Ashi') {
                    let haData = [];
                    for (let i = 0; i < data.length; i++) {
                        let prev = haData[i - 1];
                        let open = prev ? (prev.open + prev.close) / 2 : (data[i].open + data[i].close) / 2;
                        let close = (data[i].open + data[i].high + data[i].low + data[i].close) / 4;
                        let high = Math.max(data[i].high, open, close);
                        let low = Math.min(data[i].low, open, close);
                        haData.push({ time: data[i].time, open, high, low, close });
                    }
                    return haData;
                }
                return data;
            }

            function updateMainSeriesData() {
                if (candleSeries) {
                    candleSeries.setData(formatData(currentCandleData, currentChartType));
                }
            }

            createMainSeries(currentChartType);

            const volumeSeries = chart2.addHistogramSeries({
                color: '${Colors.green}',
                priceFormat: { type: 'volume' },
                lastValueVisible: false,
                priceLineVisible: false,
            });
            const volMA5Series = chart2.addLineSeries({ color: '#FCD535', lineWidth: 1, visible: true, crosshairMarkerVisible: false, lastValueVisible: false, priceLineVisible: false, priceFormat: { type: 'volume' } });
            const volMA10Series = chart2.addLineSeries({ color: '#C056B9', lineWidth: 1, visible: true, crosshairMarkerVisible: false, lastValueVisible: false, priceLineVisible: false, priceFormat: { type: 'volume' } });
            chart2.priceScale('right').applyOptions({
                scaleMargins: { top: 0.1, bottom: 0 },
                borderVisible: false,
            });

            const wmrSeries = chart3.addLineSeries({ color: '#FCD535', lineWidth: 1, title: 'Wm %R(14)' });
            const obvSeries = chart4.addLineSeries({ color: '#FCD535', lineWidth: 1, title: '' });
            const obvMASeries = chart4.addLineSeries({ color: '#C056B9', lineWidth: 1, title: '' });
            const obvEMASeries = chart4.addLineSeries({ color: '#00C7D8', lineWidth: 1, title: '' });
            
            const kLineSeries = chartKDJ.addLineSeries({ color: '#FCD535', lineWidth: 1, title: '' });
            const dLineSeries = chartKDJ.addLineSeries({ color: '#C056B9', lineWidth: 1, title: '' });
            const jLineSeries = chartKDJ.addLineSeries({ color: '#0ECB81', lineWidth: 1, title: '' });

            const stochKSeries = chartStochRSI.addLineSeries({ color: '#FCD535', lineWidth: 1, title: '' });
            const stochDSeries = chartStochRSI.addLineSeries({ color: '#C056B9', lineWidth: 1, title: '' });

            const atrSeries = chartATR.addLineSeries({ color: '#FCD535', lineWidth: 1, title: 'ATR', lastValueVisible: false, priceLineVisible: false });
            
            const rsi6Series = chartRSI.addLineSeries({ color: '#FCD535', lineWidth: 2, title: '', lastValueVisible: false, priceLineVisible: false, priceFormat: { type: 'custom', formatter: v => v.toFixed(2), minMove: 0.01 } });
            const rsi14Series = chartRSI.addLineSeries({ color: '#C056B9', lineWidth: 2, title: '', lastValueVisible: false, priceLineVisible: false, priceFormat: { type: 'custom', formatter: v => v.toFixed(2), minMove: 0.01 } });
            const rsi24Series = chartRSI.addLineSeries({ color: '#0ECB81', lineWidth: 2, title: '', lastValueVisible: false, priceLineVisible: false, priceFormat: { type: 'custom', formatter: v => v.toFixed(2), minMove: 0.01 } });
            const rsiUpperSeries = chartRSI.addLineSeries({ color: '#848E9C', lineWidth: 1, lineStyle: 2, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false });
            const rsiLowerSeries = chartRSI.addLineSeries({ color: '#848E9C', lineWidth: 1, lineStyle: 2, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false });
            
            const macdHistSeries = chartMACD.addHistogramSeries({ color: '#0ECB81', title: '', lastValueVisible: false, priceLineVisible: false });
            const macdLineSeries = chartMACD.addLineSeries({ color: '#FCD535', lineWidth: 2, title: '', lastValueVisible: false, priceLineVisible: false });
            const macdSignalSeries = chartMACD.addLineSeries({ color: '#C056B9', lineWidth: 2, title: '', lastValueVisible: false, priceLineVisible: false });
            // Zero baseline for MACD - Binance style thin dashed line at 0
            const macdZeroSeries = chartMACD.addLineSeries({ color: 'rgba(132,142,156,0.4)', lineWidth: 1, lineStyle: 0, title: '', lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false });
            chartMACD.priceScale('right').applyOptions({
                scaleMargins: { top: 0.15, bottom: 0.15 },
                borderVisible: false,
            });
            chartRSI.priceScale('right').applyOptions({
                scaleMargins: { top: 0.08, bottom: 0.08 },
                borderVisible: false,
            });
            chartKDJ.priceScale('right').applyOptions({
                scaleMargins: { top: 0.08, bottom: 0.08 },
                borderVisible: false,
            });
            chartStochRSI.priceScale('right').applyOptions({
                scaleMargins: { top: 0.08, bottom: 0.08 },
                borderVisible: false,
            });
            chartATR.priceScale('right').applyOptions({
                scaleMargins: { top: 0.08, bottom: 0.05 },
                borderVisible: false,
            });
            
            const bbUpperSeries = chart1.addLineSeries({ color: '#FCD535', lineWidth: 1, visible: false, crosshairMarkerVisible: false, lastValueVisible: false, priceLineVisible: false, autoscaleInfoProvider: () => null });
            const bbLowerSeries = chart1.addLineSeries({ color: '#8A2BE2', lineWidth: 1, visible: false, crosshairMarkerVisible: false, lastValueVisible: false, priceLineVisible: false, autoscaleInfoProvider: () => null });
            const bbMiddleSeries = chart1.addLineSeries({ color: '#C056B9', lineWidth: 1, visible: false, crosshairMarkerVisible: false, lastValueVisible: false, priceLineVisible: false, autoscaleInfoProvider: () => null });
            const emaSeries = chart1.addLineSeries({ color: '#C056B9', lineWidth: 1, visible: false, lastValueVisible: false, priceLineVisible: false, autoscaleInfoProvider: () => null });
            const maSeriesArr = Array.from({ length: 10 }, (_, i) => chart1.addLineSeries({
                color: ['#FCD535','#C056B9','#0ECB81','#3375FF','#FF6838','#00C7D8','#8B5CF6','#F97316','#10B981','#EF4444'][i],
                lineWidth: 1, visible: false, lastValueVisible: false, priceLineVisible: false, autoscaleInfoProvider: () => null
            }));
            const sma7Series = maSeriesArr[0];
            const sma25Series = maSeriesArr[1];
            const sma99Series = maSeriesArr[2];
            const emaSeriesArr = Array.from({ length: 10 }, (_, i) => chart1.addLineSeries({
                color: ['#FCD535','#C056B9','#0ECB81','#3375FF','#FF6838','#00C7D8','#8B5CF6','#F97316','#10B981','#EF4444'][i],
                lineWidth: 1, visible: false, lastValueVisible: false, priceLineVisible: false, autoscaleInfoProvider: () => null
            }));
            // SAR: rendered as dots using line series with no line, only markers
            const sarBullSeries = chart1.addLineSeries({ color: '#0ECB81', lineWidth: 0, visible: false, lastValueVisible: false, priceLineVisible: false, lineVisible: false, pointMarkersVisible: true, pointMarkersRadius: 2, autoscaleInfoProvider: () => null });
            const sarBearSeries = chart1.addLineSeries({ color: '#F6465D', lineWidth: 0, visible: false, lastValueVisible: false, priceLineVisible: false, lineVisible: false, pointMarkersVisible: true, pointMarkersRadius: 2, autoscaleInfoProvider: () => null });
            // AVL: Average Value Line (mid of OHLC)
            const avlSeries = chart1.addLineSeries({ color: '#FF9800', lineWidth: 1, visible: false, lastValueVisible: false, priceLineVisible: false, autoscaleInfoProvider: () => null });
            // SuperTrend: two lines, green for uptrend, red for downtrend
            const superUpSeries = chart1.addLineSeries({ color: '#0ECB81', lineWidth: 2, visible: false, lastValueVisible: false, priceLineVisible: false, autoscaleInfoProvider: () => null });
            const superDownSeries = chart1.addLineSeries({ color: '#F6465D', lineWidth: 2, visible: false, lastValueVisible: false, priceLineVisible: false, autoscaleInfoProvider: () => null });

            function calculateSMA(data, count) {
                var result = [];
                for (var i = count - 1; i < data.length; i++) {
                    var sum = 0;
                    for (var j = 0; j < count; j++) { sum += data[i - j].close; }
                    result.push({ time: data[i].time, value: sum / count });
                }
                return result;
            }

            function calculateVolSMA(data, period) {
                let sma = [];
                for (let i = 0; i < data.length; i++) {
                    if (i < period - 1) continue;
                    let sum = 0;
                    for (let j = 0; j < period; j++) {
                        sum += data[i - j].value;
                    }
                    sma.push({ time: data[i].time, value: sum / period });
                }
                return sma;
            }

            function calculateWmR(data, period) {
                var result = [];
                for (var i = period - 1; i < data.length; i++) {
                    var maxHigh = data[i].high, minLow = data[i].low;
                    for (var j = 0; j < period; j++) {
                        if (data[i-j].high > maxHigh) maxHigh = data[i-j].high;
                        if (data[i-j].low < minLow) minLow = data[i-j].low;
                    }
                    var wmr = maxHigh === minLow ? 0 : ((maxHigh - data[i].close) / (maxHigh - minLow)) * -100;
                    result.push({ time: data[i].time, value: wmr });
                }
                return result;
            }

            function calculateEMA(data, period) {
                if(!data || data.length === 0) return [];
                var result = [];
                var multiplier = 2 / (period + 1);
                var ema = data[0].close !== undefined ? data[0].close : data[0].value;
                for (var i = 0; i < data.length; i++) {
                    let val = data[i].close !== undefined ? data[i].close : data[i].value;
                    if (i === 0) { ema = val; } 
                    else { ema = (val - ema) * multiplier + ema; }
                    result.push({ time: data[i].time, value: ema });
                }
                return result;
            }

            function calculateRSI(data, period) {
                var result = [];
                if (data.length <= period) return result;
                var gains = 0, losses = 0;
                for (var i = 1; i <= period; i++) {
                    var change = data[i].close - data[i-1].close;
                    if (change > 0) gains += change;
                    else losses -= change;
                }
                gains /= period;
                losses /= period;
                var rs = losses === 0 ? 100 : gains / losses;
                result.push({ time: data[period].time, value: 100 - (100 / (1 + rs)) });

                for (var i = period + 1; i < data.length; i++) {
                    var change = data[i].close - data[i-1].close;
                    if (change > 0) {
                        gains = (gains * (period - 1) + change) / period;
                        losses = (losses * (period - 1)) / period;
                    } else {
                        gains = (gains * (period - 1)) / period;
                        losses = (losses * (period - 1) - change) / period;
                    }
                    var rs = losses === 0 ? 100 : gains / losses;
                    result.push({ time: data[i].time, value: 100 - (100 / (1 + rs)) });
                }
                return result;
            }

            function calculateMACD(data, fastPeriod, slowPeriod, signalPeriod) {
                var fastEMA = calculateEMA(data, fastPeriod || 12);
                var slowEMA = calculateEMA(data, slowPeriod || 26);
                if (fastEMA.length === 0 || slowEMA.length === 0) return [];
                
                // fastEMA starts earlier than slowEMA (smaller period = more data points)
                // We need to align by time: offset fastEMA to match slowEMA start
                var offset = fastEMA.length - slowEMA.length;
                
                var macdLine = [];
                for (var i = 0; i < slowEMA.length; i++) {
                    // fastEMA[i + offset] corresponds to same candle as slowEMA[i]
                    macdLine.push({ time: slowEMA[i].time, close: fastEMA[i + offset].value - slowEMA[i].value });
                }
                
                var signalEMA = calculateEMA(macdLine, signalPeriod || 9);
                if (signalEMA.length === 0) return [];
                
                // Signal EMA also has fewer points than macdLine
                var signalOffset = macdLine.length - signalEMA.length;
                
                var result = [];
                for (var i = 0; i < signalEMA.length; i++) {
                    var macdVal = macdLine[i + signalOffset].close;
                    var sigVal = signalEMA[i].value;
                    var hist = macdVal - sigVal;
                    var prevHist = i > 0 ? (macdLine[i + signalOffset - 1].close - signalEMA[i - 1].value) : hist;
                    result.push({
                        time: signalEMA[i].time,
                        macd: macdVal,
                        signal: sigVal,
                        histogram: hist,
                        prevHistogram: prevHist
                    });
                }
                return result;
            }

            function calculateBollingerBands(data, period, stdDev) {
                var result = [];
                var sma = calculateSMA(data, period);
                for(var i=0; i<sma.length; i++) {
                    var sum = 0;
                    // sma[i] corresponds to data[i + period - 1].
                    // Let's find the original data indices for variance calculation.
                    // Actually, simple calculation:
                    var startIdx = i; // since sma array is offset by period-1, i corresponds to data[i+period-1]
                    var endIdx = i + period - 1;
                    if (endIdx < data.length) {
                        for(var j=startIdx; j<=endIdx; j++) {
                            sum += Math.pow(data[j].close - sma[i].value, 2);
                        }
                        var sd = Math.sqrt(sum / period);
                        result.push({
                            time: sma[i].time,
                            upper: sma[i].value + (stdDev * sd),
                            lower: sma[i].value - (stdDev * sd),
                            middle: sma[i].value
                        });
                    }
                }
                return result;
            }

            function calculateOBV(data) {
                var result = [];
                var obv = 0;
                for (var i = 0; i < data.length; i++) {
                    if (i === 0) obv = data[i].volume || 0;
                    else if (data[i].close > data[i-1].close) obv += (data[i].volume || 0);
                    else if (data[i].close < data[i-1].close) obv -= (data[i].volume || 0);
                    result.push({ time: data[i].time, value: obv });
                }
                return result;
            }

            function calculateKDJ(data, n=9, m1=3, m2=3) {
                let result = [];
                for (let i = 0; i < data.length; i++) {
                    if (i < n - 1) {
                        result.push({ time: data[i].time, k: 50, d: 50, j: 50 });
                        continue;
                    }
                    let maxHigh = data[i].high;
                    let minLow = data[i].low;
                    for (let j = 0; j < n; j++) {
                        maxHigh = Math.max(maxHigh, data[i - j].high);
                        minLow = Math.min(minLow, data[i - j].low);
                    }
                    let rsv = (maxHigh === minLow) ? 50 : ((data[i].close - minLow) / (maxHigh - minLow)) * 100;
                    
                    let prevK = i > 0 ? result[i-1].k : 50;
                    let prevD = i > 0 ? result[i-1].d : 50;
                    
                    let k = (rsv + (m1 - 1) * prevK) / m1;
                    let d = (k + (m2 - 1) * prevD) / m2;
                    let j = 3 * k - 2 * d;
                    
                    result.push({ time: data[i].time, k, d, j });
                }
                return result;
            }

            function calculateStochRSI(data, rsiPeriod=14, stochPeriod=14, kPeriod=3, dPeriod=3) {
                let rsiData = calculateRSI(data, rsiPeriod);
                let result = [];
                for (let i = 0; i < rsiData.length; i++) {
                    if (i < stochPeriod - 1) {
                        result.push({ time: rsiData[i].time, k: 50, d: 50 });
                        continue;
                    }
                    let maxRsi = rsiData[i].value;
                    let minRsi = rsiData[i].value;
                    for (let j = 0; j < stochPeriod; j++) {
                        maxRsi = Math.max(maxRsi, rsiData[i - j].value);
                        minRsi = Math.min(minRsi, rsiData[i - j].value);
                    }
                    let stochRsi = (maxRsi === minRsi) ? 50 : ((rsiData[i].value - minRsi) / (maxRsi - minRsi)) * 100;
                    
                    let prevK = i > 0 ? result[i-1].k : 50;
                    let prevD = i > 0 ? result[i-1].d : 50;
                    
                    let k = (stochRsi + (kPeriod - 1) * prevK) / kPeriod;
                    let d = (k + (dPeriod - 1) * prevD) / dPeriod;
                    
                    result.push({ time: rsiData[i].time, k, d });
                }
                return result;
            }

            function calculateATRLine(data, period=14) {
                if (!data || data.length < period) return [];
                let result = [];
                let trArr = [];
                for (let i = 0; i < data.length; i++) {
                    if (i === 0) {
                        trArr.push(data[i].high - data[i].low);
                    } else {
                        let tr = Math.max(
                            data[i].high - data[i].low,
                            Math.abs(data[i].high - data[i-1].close),
                            Math.abs(data[i].low - data[i-1].close)
                        );
                        trArr.push(tr);
                    }
                }
                
                let sum = 0;
                for (let i = 0; i < period; i++) sum += trArr[i];
                let prevAtr = sum / period;
                result.push({ time: data[period - 1].time, value: prevAtr });
                
                for (let i = period; i < data.length; i++) {
                    let atr = (prevAtr * (period - 1) + trArr[i]) / period;
                    result.push({ time: data[i].time, value: atr });
                    prevAtr = atr;
                }
                return result;
            }

            function calculateParabolicSAR(data, startAF, stepAF, maxAF) {
                var bull = [], bear = [];
                if (data.length < 2) return { bull, bear };
                var af = startAF, ep, sar, isRising;
                // initialise from first two candles
                isRising = data[1].close > data[0].close;
                sar = isRising ? data[0].low : data[0].high;
                ep  = isRising ? data[0].high : data[0].low;
                for (var i = 1; i < data.length; i++) {
                    var prevSar = sar;
                    sar = prevSar + af * (ep - prevSar);
                    if (isRising) {
                        sar = Math.min(sar, data[i-1].low, i > 1 ? data[i-2].low : data[i-1].low);
                        if (data[i].low < sar) {
                            isRising = false; af = startAF; ep = data[i].low;
                            sar = Math.max(ep, data[i].high, i > 1 ? data[i-1].high : data[i].high);
                            bear.push({ time: data[i].time, value: sar });
                        } else {
                            if (data[i].high > ep) { ep = data[i].high; af = Math.min(af + stepAF, maxAF); }
                            bull.push({ time: data[i].time, value: sar });
                        }
                    } else {
                        sar = Math.max(sar, data[i-1].high, i > 1 ? data[i-2].high : data[i-1].high);
                        if (data[i].high > sar) {
                            isRising = true; af = startAF; ep = data[i].high;
                            sar = Math.min(ep, data[i].low, i > 1 ? data[i-1].low : data[i].low);
                            bull.push({ time: data[i].time, value: sar });
                        } else {
                            if (data[i].low < ep) { ep = data[i].low; af = Math.min(af + stepAF, maxAF); }
                            bear.push({ time: data[i].time, value: sar });
                        }
                    }
                }
                return { bull, bear };
            }

            function calculateAVL(data) {
                return data.map(d => ({ time: d.time, value: (d.open + d.high + d.low + d.close) / 4 }));
            }

            function calculateSuperTrend(data, period, multiplier) {
                if (data.length < period + 1) return { up: [], down: [] };
                // ATR
                var atr = [];
                for (var i = 1; i < data.length; i++) {
                    var tr = Math.max(
                        data[i].high - data[i].low,
                        Math.abs(data[i].high - data[i-1].close),
                        Math.abs(data[i].low - data[i-1].close)
                    );
                    atr.push(tr);
                }
                // Smooth ATR (SMA)
                var atrSmooth = [];
                for (var i = period - 1; i < atr.length; i++) {
                    var sum = 0;
                    for (var j = 0; j < period; j++) sum += atr[i-j];
                    atrSmooth.push(sum / period);
                }
                var offset = period; // offset in original data array
                var up = [], down = [];
                var prevUb = 0, prevLb = 0, prevSt = 0, prevTrend = 1;
                for (var i = 0; i < atrSmooth.length; i++) {
                    var idx = i + offset;
                    var hl2 = (data[idx].high + data[idx].low) / 2;
                    var ub = hl2 + multiplier * atrSmooth[i];
                    var lb = hl2 - multiplier * atrSmooth[i];
                    if (i > 0) {
                        lb = (lb > prevLb || data[idx-1].close < prevLb) ? lb : prevLb;
                        ub = (ub < prevUb || data[idx-1].close > prevUb) ? ub : prevUb;
                    }
                    var trend;
                    if (i === 0) { trend = 1; }
                    else if (prevTrend === -1 && data[idx].close > prevUb) { trend = 1; }
                    else if (prevTrend === 1 && data[idx].close < prevLb) { trend = -1; }
                    else { trend = prevTrend; }
                    var st = trend === 1 ? lb : ub;
                    if (trend === 1) { up.push({ time: data[idx].time, value: st }); }
                    else { down.push({ time: data[idx].time, value: st }); }
                    prevUb = ub; prevLb = lb; prevSt = st; prevTrend = trend;
                }
                return { up, down };
            }


            let currentCandleData = [];
            let currentVolumeData = [];

            function populateSubPaneData(inds) {
                if (!currentCandleData || currentCandleData.length === 0) return;
                
                if (inds.includes("MACD")) {
                    const ms = currentMacdSettings;
                    const macdData = calculateMACD(currentCandleData, ms.fast, ms.slow, ms.signal);
                    currentMacdData = macdData;
                    macdHistSeries.setData(macdData.map(d => {
                        let isUp = d.histogram >= 0;
                        let isGrow = isUp ? (d.histogram >= d.prevHistogram) : (d.histogram <= d.prevHistogram);
                        let baseColor = isUp ? (isGrow ? (ms.longGrowColor || '#0ECB81') : (ms.longFallColor || '#0ECB81')) : (isGrow ? (ms.shortGrowColor || '#F6465D') : (ms.shortFallColor || '#F6465D'));
                        let style = isUp ? (isGrow ? (ms.longGrowStyle || 'Solid') : (ms.longFallStyle || 'Hollow')) : (isGrow ? (ms.shortGrowStyle || 'Solid') : (ms.shortFallStyle || 'Hollow'));
                        let finalColor = style === 'Hollow' ? baseColor + '80' : baseColor;
                        return { time: d.time, value: d.histogram, color: finalColor };
                    }));
                    macdLineSeries.setData(macdData.map(d => ({ time: d.time, value: d.macd })));
                    macdSignalSeries.setData(macdData.map(d => ({ time: d.time, value: d.signal })));
                    macdZeroSeries.setData(currentCandleData.map(d => ({ time: d.time, value: 0 })));
                    if(macdData.length > 0) latestMACD = macdData[macdData.length - 1];
                }
                
                if (inds.includes("Relative Strength Index")) {
                    const rData6 = calculateRSI(currentCandleData, currentRsiSettings.period1 || 6);
                    const rData14 = calculateRSI(currentCandleData, currentRsiSettings.period2 || 14);
                    const rData24 = calculateRSI(currentCandleData, currentRsiSettings.period3 || 24);
                    currentRsiData6 = rData6; currentRsiData14 = rData14; currentRsiData24 = rData24;
                    rsi6Series.setData(rData6); rsi14Series.setData(rData14); rsi24Series.setData(rData24);
                    rsiUpperSeries.setData(currentCandleData.map(d => ({ time: d.time, value: currentRsiSettings.upperValue || 70 })));
                    rsiLowerSeries.setData(currentCandleData.map(d => ({ time: d.time, value: currentRsiSettings.lowerValue || 30 })));
                    if(rData6 && rData6.length > 0) latestRSI6 = rData6[rData6.length - 1];
                    if(rData14 && rData14.length > 0) latestRSI14 = rData14[rData14.length - 1];
                    if(rData24 && rData24.length > 0) latestRSI24 = rData24[rData24.length - 1];
                }

                if (inds.includes("WR")) {
                    const wrs = typeof currentWrSettings !== 'undefined' ? currentWrSettings : { period: 14, width: 1, color: '#FCD535' };
                    const wrData = calculateWmR(currentCandleData, wrs.period);
                    currentWrData = wrData;
                    wmrSeries.setData(wrData);
                    if (wrData.length > 0) latestWR = wrData[wrData.length - 1];
                }

                if (inds.includes("OBV")) {
                    const obvData = calculateOBV(currentCandleData);
                    currentObvData = obvData;
                    obvSeries.setData(obvData);
                    if (currentObvSettings.maEnabled) obvMASeries.setData(calculateSMA(obvData, currentObvSettings.maPeriod || 7));
                    if (currentObvSettings.emaEnabled) obvEMASeries.setData(calculateEMA(obvData, currentObvSettings.emaPeriod || 7));
                    if (obvData.length > 0) latestOBV = obvData[obvData.length - 1];
                }

                if (inds.includes("KDJ")) {
                    const kdjData = calculateKDJ(currentCandleData, currentKdjSettings.n || 9, currentKdjSettings.m1 || 3, currentKdjSettings.m2 || 3);
                    currentKdjData = kdjData;
                    kLineSeries.setData(kdjData.map(d => ({ time: d.time, value: d.k })));
                    dLineSeries.setData(kdjData.map(d => ({ time: d.time, value: d.d })));
                    jLineSeries.setData(kdjData.map(d => ({ time: d.time, value: d.j })));
                }

                if (inds.includes("StochRSI")) {
                    const stochSet = typeof currentStochRsiSettings !== 'undefined' ? currentStochRsiSettings : { lengthRSI: 14, lengthStoch: 14, smoothK: 3, smoothD: 3, kEnabled: true, dEnabled: true };
                    const stochRsiData = calculateStochRSI(currentCandleData, stochSet.lengthRSI, stochSet.lengthStoch, stochSet.smoothK, stochSet.smoothD);
                    currentStochRsiData = stochRsiData;
                    if (stochSet.kEnabled) stochKSeries.setData(stochRsiData.map(d => ({ time: d.time, value: d.k })));
                    if (stochSet.dEnabled) stochDSeries.setData(stochRsiData.map(d => ({ time: d.time, value: d.d })));
                    if (stochRsiData.length > 0) latestStochRSI = stochRsiData[stochRsiData.length - 1];
                }

                if (inds.includes("ATR")) {
                    const atrSet = typeof currentAtrSettings !== 'undefined' ? currentAtrSettings : { period: 14, width: 1, color: '#FCD535' };
                    const atrData = calculateATRLine(currentCandleData, atrSet.period);
                    currentAtrData = atrData;
                    atrSeries.setData(atrData);
                    if (atrData.length > 0) latestATR = atrData[atrData.length - 1];
                }
            }

            const handleMessage = function(event) {
                try {
                    const message = JSON.parse(event.data);
                    if (message.type === 'config') {
                        window.isCurrentINR = message.isINR;
                        window.currentPriceDecimal = message.priceDecimal;
                        
                        chart1.applyOptions({
                            localization: {
                                priceFormatter: function(price) {
                                    if (price == null || isNaN(price)) return price;
                                    var parts = Number(price).toFixed(message.priceDecimal).split('.');
                                    if (window.isCurrentINR) {
                                        var intPart = parts[0];
                                        var lastThree = intPart.slice(-3);
                                        var rest = intPart.slice(0, -3);
                                        parts[0] = rest ? rest.replace(/\\B(?=(\\d{2})+(?!\\d))/g, ",") + ',' + lastThree : lastThree;
                                    } else {
                                        parts[0] = parts[0].replace(/\\B(?=(\\d{3})+(?!\\d))/g, ",");
                                    }
                                    return parts.join('.');
                                }
                            }
                        });
                        
                        // Force all existing indicator series on chart1 to use the correct decimal precision 
                        // so they don't accidentally lock the price scale to default 2 decimals.
                        const newMinMove = 1 / Math.pow(10, message.priceDecimal);
                        const newPriceFormat = {
                            type: 'custom',
                            minMove: newMinMove,
                            formatter: function(val) {
                                if (val == null || isNaN(val)) return '';
                                var parts = Number(val).toFixed(message.priceDecimal).split('.');
                                if (window.isCurrentINR) {
                                    var intPart = parts[0];
                                    var lastThree = intPart.slice(-3);
                                    var rest = intPart.slice(0, -3);
                                    parts[0] = rest ? rest.replace(/\\B(?=(\\d{2})+(?!\\d))/g, ",") + ',' + lastThree : lastThree;
                                } else {
                                    parts[0] = parts[0].replace(/\\B(?=(\\d{3})+(?!\\d))/g, ",");
                                }
                                return parts.join('.');
                            }
                        };
                        
                        [
                            ...(typeof maSeriesArr !== 'undefined' ? maSeriesArr : []),
                            ...(typeof emaSeriesArr !== 'undefined' ? emaSeriesArr : []),
                            bbUpperSeries, bbLowerSeries, bbMiddleSeries,
                            emaSeries, sarBullSeries, sarBearSeries, avlSeries,
                            superUpSeries, superDownSeries
                        ].forEach(s => {
                            if (s) s.applyOptions({ priceFormat: newPriceFormat });
                        });

                        // Recreate the series with the new decimal precision to ensure internal tick generators use the correct minMove
                        createMainSeries(currentChartType);
                        
                        // We must re-apply data if we already had it (unlikely since config usually arrives first, but safe)
                        if (currentCandleData && currentCandleData.length > 0) {
                            updateMainSeriesData();
                        }
                    } else if (message.type === 'noMoreData') {
                        noMoreData = true;
                        isLoadingMore = false;
                    } else if (message.type === 'resetLoadingMore') {
                        isLoadingMore = false;
                    } else if (message.type === 'historical') {
                        isSyncing = true;
                        if (!message.isLoadMore) {
                            noMoreData = false;
                        }
                        if (message.symbol) { currentSymbol = message.symbol; window.isCurrentINR = message.symbol.indexOf('INR') !== -1; }
                        if (message.interval) currentInterval = message.interval;
                        
                        let addedCount = 0;
                        let oldLogical = null;
                        if (message.isLoadMore && currentCandleData && currentCandleData.length > 0) {
                            try { oldLogical = chart1.timeScale().getVisibleLogicalRange(); } catch(e) {}
                            
                            const oldestExistingTime = currentCandleData[0].time;
                            const newCandles = message.candleData ? message.candleData.filter(c => c.time < oldestExistingTime) : [];
                            addedCount = newCandles.length;
                            
                            if (addedCount > 0) {
                                currentCandleData = [...newCandles, ...currentCandleData];
                                currentCandleData.sort((a, b) => a.time - b.time);
                                currentCandleData = currentCandleData.filter((item, pos, arr) => pos === 0 || item.time > arr[pos - 1].time);

                                const newVolumes = message.volumeData ? message.volumeData.filter(v => v.time < oldestExistingTime) : [];
                                currentVolumeData = [...newVolumes, ...currentVolumeData];
                                currentVolumeData.sort((a, b) => a.time - b.time);
                                currentVolumeData = currentVolumeData.filter((item, pos, arr) => pos === 0 || item.time > arr[pos - 1].time);
                            } else if (message.noMoreData) {
                                noMoreData = true;
                            }
                        } else {
                            currentCandleData = message.candleData || [];
                            currentVolumeData = message.volumeData || [];
                        }

                        if (!message.isLoadMore && message.symbol) {
                            window.isCurrentINR = message.symbol.indexOf('INR') !== -1;
                            chart1.applyOptions({
                                localization: {
                                    priceFormatter: function(price) {
                                        if (price == null || isNaN(price)) return price;
                                        var parts = Number(price).toFixed(window.currentPriceDecimal || 2).split('.');
                                        if (window.isCurrentINR) {
                                            var intPart = parts[0];
                                            var lastThree = intPart.slice(-3);
                                            var rest = intPart.slice(0, -3);
                                            parts[0] = rest ? rest.replace(/\\B(?=(\\d{2})+(?!\\d))/g, ",") + ',' + lastThree : lastThree;
                                        } else {
                                            parts[0] = parts[0].replace(/\\B(?=(\\d{3})+(?!\\d))/g, ",");
                                        }
                                        return parts.join('.');
                                    }
                                }
                            });
                        }
                        updateMainSeriesData();
                        const processedVolumeData = currentVolumeData.map(v => {
                            const isUp = v.color === '#0ECB81' || v.color === '#02C076' || v.color === 'rgba(14, 203, 129, 0.3)';
                            let newColor = isUp ? '#0ECB81' : '#F6465D';
                            if (isUp && currentVolSettings.longStyle === 'Hollow') newColor = 'rgba(14, 203, 129, 0.3)';
                            if (!isUp && currentVolSettings.shortStyle === 'Hollow') newColor = 'rgba(246, 70, 93, 0.3)';
                            return { ...v, color: newColor };
                        });
                        volumeSeries.setData(processedVolumeData);
                        
                        const vma5Data = calculateVolSMA(currentVolumeData, currentVolSettings.ma1Period);
                        const vma10Data = calculateVolSMA(currentVolumeData, currentVolSettings.ma2Period);
                        currentVolVMA5Data = vma5Data;
                        currentVolVMA10Data = vma10Data;
                        volMA5Series.setData(vma5Data);
                        volMA10Series.setData(vma10Data);
                        
                        const wrs = typeof currentWrSettings !== 'undefined' ? currentWrSettings : { period: 14, width: 1, color: '#FCD535' };
                        const wrData = calculateWmR(currentCandleData, wrs.period);
                        currentWrData = wrData;
                        if (wrData.length > 0) latestWR = wrData[wrData.length - 1];
                        wmrSeries.applyOptions({ color: wrs.color, lineWidth: wrs.width, title: 'Wm %R(' + wrs.period + ')' });
                        wmrSeries.setData(wrData);
                        const obvData = calculateOBV(currentCandleData);
                        currentObvData = obvData;
                        obvSeries.applyOptions({ lineWidth: currentObvSettings.obvWidth || 1, color: currentObvSettings.obvColor || '#FCD535' });
                        obvMASeries.applyOptions({ visible: currentObvSettings.maEnabled, lineWidth: currentObvSettings.maWidth || 1, color: currentObvSettings.maColor || '#C056B9' });
                        obvEMASeries.applyOptions({ visible: currentObvSettings.emaEnabled, lineWidth: currentObvSettings.emaWidth || 1, color: currentObvSettings.emaColor || '#00C7D8' });
                        obvSeries.setData(obvData);
                        if (currentObvSettings.maEnabled) obvMASeries.setData(calculateSMA(obvData, currentObvSettings.maPeriod || 7));
                        if (currentObvSettings.emaEnabled) obvEMASeries.setData(calculateEMA(obvData, currentObvSettings.emaPeriod || 7));
                        if (obvData.length > 0) latestOBV = obvData[obvData.length - 1];
                        
                        
                        const rData6 = calculateRSI(currentCandleData, currentRsiSettings.period1 || 6);
                        const rData14 = calculateRSI(currentCandleData, currentRsiSettings.period2 || 14);
                        const rData24 = calculateRSI(currentCandleData, currentRsiSettings.period3 || 24);
                        currentRsiData6 = rData6;
                        currentRsiData14 = rData14;
                        currentRsiData24 = rData24;
                        rsi6Series.applyOptions({ visible: currentRsiSettings.rsi1Enabled !== false, lineWidth: currentRsiSettings.width1 || 1, color: currentRsiSettings.color1 || '#FCD535' });
                        rsi14Series.applyOptions({ visible: currentRsiSettings.rsi2Enabled !== false, lineWidth: currentRsiSettings.width2 || 1, color: currentRsiSettings.color2 || '#C056B9' });
                        rsi24Series.applyOptions({ visible: currentRsiSettings.rsi3Enabled !== false, lineWidth: currentRsiSettings.width3 || 1, color: currentRsiSettings.color3 || '#0ECB81' });
                        rsiUpperSeries.applyOptions({ visible: currentRsiSettings.upperEnabled !== false, lineWidth: currentRsiSettings.upperWidth || 1, color: currentRsiSettings.upperColor || '#848E9C' });
                        rsiLowerSeries.applyOptions({ visible: currentRsiSettings.lowerEnabled !== false, lineWidth: currentRsiSettings.lowerWidth || 1, color: currentRsiSettings.lowerColor || '#848E9C' });
                        
                        rsi6Series.setData(rData6);
                        rsi14Series.setData(rData14);
                        rsi24Series.setData(rData24);
                        
                        if (currentCandleData.length > 0) {
                            rsiUpperSeries.setData(currentCandleData.map(d => ({ time: d.time, value: currentRsiSettings.upperValue || 70 })));
                            rsiLowerSeries.setData(currentCandleData.map(d => ({ time: d.time, value: currentRsiSettings.lowerValue || 30 })));
                        }
                        const ms = currentMacdSettings;
                        const macdData = calculateMACD(currentCandleData, ms.fast, ms.slow, ms.signal);
                        currentMacdData = macdData;
                        macdLineSeries.applyOptions({ visible: ms.difEnabled !== false, color: ms.difColor || '#FCD535', lineWidth: ms.difWidth || 1 });
                        macdSignalSeries.applyOptions({ visible: ms.deaEnabled !== false, color: ms.deaColor || '#C056B9', lineWidth: ms.deaWidth || 1 });
                        macdHistSeries.applyOptions({ visible: ms.macdEnabled !== false });
                        
                        macdHistSeries.setData(macdData.map(d => {
                            let isUp = d.histogram >= 0;
                            let isGrow = isUp ? (d.histogram >= d.prevHistogram) : (d.histogram <= d.prevHistogram);
                            // Binance: positive growing=solid green, positive falling=hollow green, negative growing=solid red, negative falling=hollow red
                            let baseColor = isUp ? (isGrow ? (ms.longGrowColor || '#0ECB81') : (ms.longFallColor || '#0ECB81')) : (isGrow ? (ms.shortGrowColor || '#F6465D') : (ms.shortFallColor || '#F6465D'));
                            let style = isUp ? (isGrow ? (ms.longGrowStyle || 'Solid') : (ms.longFallStyle || 'Hollow')) : (isGrow ? (ms.shortGrowStyle || 'Solid') : (ms.shortFallStyle || 'Hollow'));
                            let finalColor = style === 'Hollow' ? baseColor + '80' : baseColor; // 80 = 50% opacity for hollow
                            return { time: d.time, value: d.histogram, color: finalColor };
                        }));
                        macdLineSeries.setData(macdData.map(d => ({ time: d.time, value: d.macd })));
                        macdSignalSeries.setData(macdData.map(d => ({ time: d.time, value: d.signal })));
                        // Zero baseline - draw at 0 across all MACD candles
                        if (currentCandleData.length > 0) {
                            macdZeroSeries.setData(currentCandleData.map(d => ({ time: d.time, value: 0 })));
                        }
                        
                        const bbData = calculateBollingerBands(currentCandleData, currentBollSettings.period || 20, currentBollSettings.multiplier || 2);
                        bbUpperSeries.applyOptions({ lineWidth: currentBollSettings.width || 1, color: currentBollSettings.upperColor || '#FCD535' });
                        bbLowerSeries.applyOptions({ lineWidth: currentBollSettings.width || 1, color: currentBollSettings.lowerColor || '#8A2BE2' });
                        bbMiddleSeries.applyOptions({ lineWidth: currentBollSettings.width || 1, color: currentBollSettings.midColor || '#C056B9', lineStyle: 0 });
                        bbUpperSeries.setData(bbData.map(d => ({ time: d.time, value: d.upper })));
                        bbLowerSeries.setData(bbData.map(d => ({ time: d.time, value: d.lower })));
                        bbMiddleSeries.setData(bbData.map(d => ({ time: d.time, value: d.middle })));
                        
                        emaSeries.setData(calculateEMA(currentCandleData, 20));
                        
                        currentSarData = calculateParabolicSAR(currentCandleData, currentSarSettings.step || 0.02, currentSarSettings.step || 0.02, currentSarSettings.max || 0.2);
                        sarBullSeries.applyOptions({ color: currentSarSettings.bullColor || '#0ECB81' });
                        sarBearSeries.applyOptions({ color: currentSarSettings.bearColor || '#F6465D' });
                        sarBullSeries.setData(currentSarData.bull);
                        sarBearSeries.setData(currentSarData.bear);
                        
                        const avlSet = typeof currentAvlSettings !== 'undefined' ? currentAvlSettings : { width: 1, color: '#FF9800' };
                        avlSeries.applyOptions({ color: avlSet.color, lineWidth: avlSet.width });
                        currentAvlData = calculateAVL(currentCandleData);
                        avlSeries.setData(currentAvlData);
                        
                        if (activeInds.includes('SUPER')) {
                            currentSuperData = calculateSuperTrend(currentCandleData, currentSuperSettings.period, currentSuperSettings.multiplier);
                            superUpSeries.setData(currentSuperData.up);
                            superDownSeries.setData(currentSuperData.down);
                        }
                        
                        // Cache latest for legend
                        if(bbData.length > 0) latestBB = bbData[bbData.length - 1];
                        latestSMAs = [];
                        if (showSMAActive) {
                            currentMASettings.forEach((s, i) => {
                                const isVisible = s.enabled;
                                maSeriesArr[i].applyOptions({ visible: isVisible, color: s.color || ['#FCD535','#C056B9','#0ECB81','#3375FF','#FF6838','#00C7D8','#8B5CF6','#F97316','#10B981','#EF4444'][i], lineWidth: s.width || 1 });
                                if (isVisible && currentCandleData.length > 0) {
                                    const sData = calculateSMA(currentCandleData, s.period);
                                    maSeriesArr[i].setData(sData);
                                    if (sData.length > 0) latestSMAs.push({ period: s.period, value: sData[sData.length - 1].value, color: s.color || ['#FCD535','#C056B9','#0ECB81','#3375FF','#FF6838','#00C7D8','#8B5CF6','#F97316','#10B981','#EF4444'][i] });
                                } else {
                                    maSeriesArr[i].setData([]);
                                }
                            });
                        } else {
                            maSeriesArr.forEach(s => s.applyOptions({ visible: false }));
                        }
                        latestEMAs = [];
                        if (showEMAActive) {
                            currentEMASettings.forEach((s, i) => {
                                const isVisible = s.enabled;
                                emaSeriesArr[i].applyOptions({ visible: isVisible, color: s.color || ['#FCD535','#C056B9','#0ECB81','#3375FF','#FF6838','#00C7D8','#8B5CF6','#F97316','#10B981','#EF4444'][i], lineWidth: s.width || 1 });
                                if (isVisible && currentCandleData.length > 0) {
                                    const eData = calculateEMA(currentCandleData, s.period);
                                    emaSeriesArr[i].setData(eData);
                                    if (eData.length > 0) latestEMAs.push({ period: s.period, value: eData[eData.length - 1].value, color: s.color || ['#FCD535','#C056B9','#0ECB81','#3375FF','#FF6838','#00C7D8','#8B5CF6','#F97316','#10B981','#EF4444'][i] });
                                } else {
                                    emaSeriesArr[i].setData([]);
                                }
                            });
                        } else {
                            emaSeriesArr.forEach(s => s.applyOptions({ visible: false }));
                        }
                        if(rData6 && rData6.length > 0) latestRSI6 = rData6[rData6.length - 1];
                        if(rData14 && rData14.length > 0) latestRSI14 = rData14[rData14.length - 1];
                        if(rData24 && rData24.length > 0) latestRSI24 = rData24[rData24.length - 1];
                        if(macdData.length > 0) latestMACD = macdData[macdData.length - 1];
                        if(currentVolumeData.length > 0) latestVol = currentVolumeData[currentVolumeData.length - 1];
                        const vMA5 = calculateVolSMA(currentVolumeData, currentVolSettings.ma1Period);
                        if(vMA5.length > 0) latestVolMA5 = vMA5[vMA5.length - 1];
                        const vMA10 = calculateVolSMA(currentVolumeData, currentVolSettings.ma2Period);
                        if(vMA10.length > 0) latestVolMA10 = vMA10[vMA10.length - 1];
                        const kdjData = calculateKDJ(currentCandleData, currentKdjSettings.n || 9, currentKdjSettings.m1 || 3, currentKdjSettings.m2 || 3);
                        currentKdjData = kdjData;
                        kLineSeries.applyOptions({ lineWidth: currentKdjSettings.kWidth || 1, color: currentKdjSettings.kColor || '#FCD535' });
                        dLineSeries.applyOptions({ lineWidth: currentKdjSettings.dWidth || 1, color: currentKdjSettings.dColor || '#0ECB81' });
                        jLineSeries.applyOptions({ lineWidth: currentKdjSettings.jWidth || 1, color: currentKdjSettings.jColor || '#C056B9' });
                        kLineSeries.setData(kdjData.map(d => ({ time: d.time, value: d.k })));
                        dLineSeries.setData(kdjData.map(d => ({ time: d.time, value: d.d })));
                        jLineSeries.setData(kdjData.map(d => ({ time: d.time, value: d.j })));

                        const stochSet = typeof currentStochRsiSettings !== 'undefined' ? currentStochRsiSettings : { lengthRSI: 14, lengthStoch: 14, smoothK: 3, smoothD: 3, kEnabled: true, kWidth: 1, kColor: '#FCD535', dEnabled: true, dWidth: 1, dColor: '#C056B9' };
                        const stochRsiData = calculateStochRSI(currentCandleData, stochSet.lengthRSI, stochSet.lengthStoch, stochSet.smoothK, stochSet.smoothD);
                        currentStochRsiData = stochRsiData;
                        stochKSeries.applyOptions({ visible: stochSet.kEnabled, color: stochSet.kColor, lineWidth: stochSet.kWidth });
                        stochDSeries.applyOptions({ visible: stochSet.dEnabled, color: stochSet.dColor, lineWidth: stochSet.dWidth });
                        if (stochRsiData.length > 0) latestStochRSI = stochRsiData[stochRsiData.length - 1];
                        if (stochSet.kEnabled) stochKSeries.setData(stochRsiData.map(d => ({ time: d.time, value: d.k })));
                        if (stochSet.dEnabled) stochDSeries.setData(stochRsiData.map(d => ({ time: d.time, value: d.d })));

                        const atrSet = typeof currentAtrSettings !== 'undefined' ? currentAtrSettings : { period: 14, width: 1, color: '#FCD535' };
                        const atrData = calculateATRLine(currentCandleData, atrSet.period);
                        currentAtrData = atrData;
                        atrSeries.applyOptions({ color: atrSet.color, lineWidth: atrSet.width, title: 'ATR' });
                        if (atrData.length > 0) latestATR = atrData[atrData.length - 1];
                        atrSeries.setData(atrData);

                        renderLegends();

                        if (message.isLoadMore) {
                            if (addedCount > 0 && oldLogical) {
                                try {
                                    const shiftedRange = {
                                        from: oldLogical.from + addedCount,
                                        to: oldLogical.to + addedCount
                                    };
                                    chart1.timeScale().setVisibleLogicalRange(shiftedRange);
                                    targets.forEach(t => {
                                        try { t.timeScale().setVisibleLogicalRange(shiftedRange); } catch (e) {}
                                    });
                                } catch (e) {}
                            } else if (oldLogical) {
                                try {
                                    chart1.timeScale().setVisibleLogicalRange(oldLogical);
                                    targets.forEach(t => {
                                        try { t.timeScale().setVisibleLogicalRange(oldLogical); } catch (e) {}
                                    });
                                } catch (e) {}
                            }
                        } else {
                            if (currentCandleData.length > 0) {
                                const range = {
                                    from: currentCandleData[Math.max(0, currentCandleData.length - 80)].time,
                                    to: currentCandleData[currentCandleData.length - 1].time
                                };
                                chart1.timeScale().setVisibleRange(range);
                            } else {
                                chart1.timeScale().fitContent();
                            }
                            try { chart1.timeScale().scrollToRealTime(); } catch(e) {}
                        }
                        // Set chart1 to full height initially (no sub-panes active)
                        resizeAllCharts();
                        requestAnimationFrame(function() {
                            isSyncing = false;
                            isLoadingMore = false;
                        });
                    } else if (message.type === 'tick') {
                        if (!currentCandleData || currentCandleData.length === 0) return;
                        const lastCandle = currentCandleData.length > 0 ? currentCandleData[currentCandleData.length - 1] : null;
                        
                        // Prevent "Cannot update oldest data" by ignoring outdated ticks
                        if (lastCandle && message.candleData.time < lastCandle.time) {
                            return;
                        }
                        
                        const isNewCandle = !lastCandle || message.candleData.time > lastCandle.time;

                        if (lastCandle && lastCandle.time === message.candleData.time) {
                            currentCandleData[currentCandleData.length - 1] = message.candleData;
                            currentVolumeData[currentVolumeData.length - 1] = message.volumeData;
                        } else {
                            currentCandleData.push(message.candleData);
                            currentVolumeData.push(message.volumeData);
                        }
                        
                        const processedVolumeData = { ...message.volumeData };
                        const isUpTick = processedVolumeData.color === '#0ECB81' || processedVolumeData.color === '#02C076' || processedVolumeData.color === 'rgba(14, 203, 129, 0.3)';
                        let newColorTick = isUpTick ? '#0ECB81' : '#F6465D';
                        if (isUpTick && currentVolSettings.longStyle === 'Hollow') newColorTick = 'rgba(14, 203, 129, 0.3)';
                        if (!isUpTick && currentVolSettings.shortStyle === 'Hollow') newColorTick = 'rgba(246, 70, 93, 0.3)';
                        processedVolumeData.color = newColorTick;

                        candleSeries.update(message.candleData);
                        volumeSeries.update(processedVolumeData);
                        
                        if (isNewCandle) {
                            try { chart1.timeScale().scrollToRealTime(); } catch(e) {}
                        }
                        
                        const vMA5 = calculateVolSMA(currentVolumeData, currentVolSettings.ma1Period);
                        const vMA10 = calculateVolSMA(currentVolumeData, currentVolSettings.ma2Period);
                        if (vMA5.length > 0) volMA5Series.update(vMA5[vMA5.length - 1]);
                        if (vMA10.length > 0) volMA10Series.update(vMA10[vMA10.length - 1]);
                        
                        if (vMA5.length > 0) latestVolMA5 = vMA5[vMA5.length - 1];
                        if (vMA10.length > 0) latestVolMA10 = vMA10[vMA10.length - 1];
                        latestVol = message.volumeData;

                        if (currentCandleData.length >= 14) {
                            if (activeInds.includes('Simple Moving Average')) {
                                latestSMAs = [];
                                currentMASettings.forEach((s, i) => {
                                    if (s.enabled) {
                                        const sData = calculateSMA(currentCandleData.slice(-(s.period + 1)), s.period);
                                        if (sData.length > 0) {
                                            const val = sData[sData.length - 1];
                                            maSeriesArr[i].update(val);
                                            latestSMAs.push({ period: s.period, value: val.value, color: s.color || ['#FCD535','#C056B9','#0ECB81','#3375FF','#FF6838','#00C7D8','#8B5CF6','#F97316','#10B981','#EF4444'][i] });
                                        }
                                    }
                                });
                            }

                            if (activeInds.includes('WmR')) {
                                const wrs = typeof currentWrSettings !== 'undefined' ? currentWrSettings : { period: 14 };
                                const wmr = calculateWmR(currentCandleData, wrs.period);
                                currentWrData = wmr;
                                if (wmr.length > 0) {
                                    latestWR = wmr[wmr.length - 1];
                                    wmrSeries.update(latestWR);
                                }
                            }

                            if (activeInds.includes('OBV')) {
                                const obvData = calculateOBV(currentCandleData);
                                obvSeries.setData(obvData);
                                if (currentObvSettings.maEnabled) obvMASeries.setData(calculateSMA(obvData, currentObvSettings.maPeriod || 7));
                                if (currentObvSettings.emaEnabled) obvEMASeries.setData(calculateEMA(obvData, currentObvSettings.emaPeriod || 7));
                            }
                            
                            if (activeInds.includes('Relative Strength Index')) {
                                const rData6 = calculateRSI(currentCandleData, currentRsiSettings.period1 || 6);
                                const rData14 = calculateRSI(currentCandleData, currentRsiSettings.period2 || 14);
                                const rData24 = calculateRSI(currentCandleData, currentRsiSettings.period3 || 24);
                                currentRsiData6 = rData6;
                                currentRsiData14 = rData14;
                                currentRsiData24 = rData24;
                                if (rData6.length > 0) rsi6Series.update(rData6[rData6.length - 1]);
                                if (rData14.length > 0) {
                                    rsi14Series.update(rData14[rData14.length - 1]);
                                    latestRSI = rData14[rData14.length - 1];
                                }
                                if (rData24.length > 0) rsi24Series.update(rData24[rData24.length - 1]);
                                
                                if (currentCandleData.length > 0) {
                                    const lastT = currentCandleData[currentCandleData.length - 1].time;
                                    rsiUpperSeries.update({ time: lastT, value: currentRsiSettings.upperValue || 70 });
                                    rsiLowerSeries.update({ time: lastT, value: currentRsiSettings.lowerValue || 30 });
                                }
                            }
                            
                            if (activeInds.includes('MACD')) {
                                const ms = currentMacdSettings;
                                const mData = calculateMACD(currentCandleData, ms.fast, ms.slow, ms.signal);
                                currentMacdData = mData;
                                if (mData.length > 0) {
                                    const lastM = mData[mData.length - 1];
                                    let isUp = lastM.histogram >= 0;
                                    let isGrow = isUp ? (lastM.histogram >= lastM.prevHistogram) : (lastM.histogram <= lastM.prevHistogram);
                                    let baseColor = isUp ? (isGrow ? (ms.longGrowColor || '#0ECB81') : (ms.longFallColor || '#0ECB81')) : (isGrow ? (ms.shortGrowColor || '#F6465D') : (ms.shortFallColor || '#F6465D'));
                                    let style = isUp ? (isGrow ? (ms.longGrowStyle || 'Solid') : (ms.longFallStyle || 'Hollow')) : (isGrow ? (ms.shortGrowStyle || 'Solid') : (ms.shortFallStyle || 'Hollow'));
                                    let finalColor = style === 'Hollow' ? baseColor + '80' : baseColor;
                                    
                                    macdHistSeries.update({ time: lastM.time, value: lastM.histogram, color: finalColor });
                                    macdLineSeries.update({ time: lastM.time, value: lastM.macd });
                                    macdSignalSeries.update({ time: lastM.time, value: lastM.signal });
                                    macdZeroSeries.update({ time: lastM.time, value: 0 });
                                    latestMACD = lastM;
                                }
                            }
                            
                            if (activeInds.includes('Bollinger Bands')) {
                                const bData = calculateBollingerBands(currentCandleData, 20, 2);
                                if(bData.length > 0) {
                                    const lastB = bData[bData.length - 1];
                                    bbUpperSeries.update({ time: lastB.time, value: lastB.upper });
                                    bbLowerSeries.update({ time: lastB.time, value: lastB.lower });
                                    bbMiddleSeries.update({ time: lastB.time, value: lastB.middle });
                                    latestBB = lastB;
                                }
                            }
                            
                            if (activeInds.includes('SAR')) {
                                currentSarData = calculateParabolicSAR(currentCandleData, 0.02, 0.02, 0.2);
                                sarBullSeries.setData(currentSarData.bull);
                                sarBearSeries.setData(currentSarData.bear);
                            }
                            
                            if (activeInds.includes('AVL')) {
                                currentAvlData = calculateAVL(currentCandleData);
                                avlSeries.setData(currentAvlData);
                            }
                            
                            if (activeInds.includes('SUPER')) {
                                currentSuperData = calculateSuperTrend(currentCandleData, currentSuperSettings.period, currentSuperSettings.multiplier);
                                superUpSeries.setData(currentSuperData.up);
                                superDownSeries.setData(currentSuperData.down);
                            }
                            
                            if (activeInds.includes('Exponential Moving Average')) {
                                latestEMAs = [];
                                currentEMASettings.forEach((s, i) => {
                                    if (s.enabled) {
                                        const eData = calculateEMA(currentCandleData, s.period);
                                        if (eData.length > 0) {
                                            const val = eData[eData.length - 1];
                                            emaSeriesArr[i].update(val);
                                            latestEMAs.push({ period: s.period, value: val.value, color: s.color || ['#FCD535','#C056B9','#0ECB81','#3375FF','#FF6838','#00C7D8','#8B5CF6','#F97316','#10B981','#EF4444'][i] });
                                        }
                                    }
                                });
                            }
                            
                            if (activeInds.includes('KDJ')) {
                                const kdjData = calculateKDJ(currentCandleData, currentKdjSettings.n || 9, currentKdjSettings.m1 || 3, currentKdjSettings.m2 || 3);
                                currentKdjData = kdjData;
                                latestKDJ = kdjData[kdjData.length - 1];
                                if (latestKDJ) {
                                    kLineSeries.update({ time: latestKDJ.time, value: latestKDJ.k });
                                    dLineSeries.update({ time: latestKDJ.time, value: latestKDJ.d });
                                    jLineSeries.update({ time: latestKDJ.time, value: latestKDJ.j });
                                }
                            }

                            if (activeInds.includes('StochRSI')) {
                                const stochSet = typeof currentStochRsiSettings !== 'undefined' ? currentStochRsiSettings : { lengthRSI: 14, lengthStoch: 14, smoothK: 3, smoothD: 3, kEnabled: true, kWidth: 1, kColor: '#FCD535', dEnabled: true, dWidth: 1, dColor: '#C056B9' };
                                const stochRsiData = calculateStochRSI(currentCandleData, stochSet.lengthRSI, stochSet.lengthStoch, stochSet.smoothK, stochSet.smoothD);
                                currentStochRsiData = stochRsiData;
                                latestStochRSI = stochRsiData[stochRsiData.length - 1];
                                if (latestStochRSI) {
                                    if (stochSet.kEnabled) stochKSeries.update({ time: latestStochRSI.time, value: latestStochRSI.k });
                                    if (stochSet.dEnabled) stochDSeries.update({ time: latestStochRSI.time, value: latestStochRSI.d });
                                }
                            }
                            
                            if (activeInds.includes('ATR')) {
                                const atrSet = typeof currentAtrSettings !== 'undefined' ? currentAtrSettings : { period: 14, width: 1, color: '#FCD535' };
                                const atrData = calculateATRLine(currentCandleData, atrSet.period);
                                currentAtrData = atrData;
                                latestATR = atrData[atrData.length - 1];
                                if (latestATR) {
                                    atrSeries.update({ time: latestATR.time, value: latestATR.value });
                                }
                            }

                            renderLegends();
                        }
                    } else if (message.type === 'setIndicators') {
                        const inds = message.indicators;
                        populateSubPaneData(inds);
                        if (message.settings && message.settings.wrSettings) currentWrSettings = message.settings.wrSettings;
                        if (message.settings && message.settings.stochRsiSettings) currentStochRsiSettings = message.settings.stochRsiSettings;
                        if (message.settings && message.settings.atrSettings) currentAtrSettings = message.settings.atrSettings;
                        if (message.settings && message.settings.avlSettings) currentAvlSettings = message.settings.avlSettings;
                        activeInds = inds;
                        renderLegends();
                        
                        // Toggle Main Overlays on chart1
                        const showBB = inds.includes("Bollinger Bands");
                        bbUpperSeries.applyOptions({ visible: showBB });
                        bbLowerSeries.applyOptions({ visible: showBB });
                        bbMiddleSeries.applyOptions({ visible: showBB });
                        
                        const showSMA = inds.includes("Simple Moving Average");
                        showSMAActive = showSMA;
                        const maSettings = (message.settings && message.settings.maSettings) || currentMASettings;
                        if (maSettings) currentMASettings = maSettings;
                        if (showSMA) {
                            currentMASettings.forEach((s, i) => {
                                const isVisible = s.enabled;
                                maSeriesArr[i].applyOptions({ visible: isVisible, color: s.color || ['#FCD535','#C056B9','#0ECB81','#3375FF','#FF6838','#00C7D8','#8B5CF6','#F97316','#10B981','#EF4444'][i], lineWidth: s.width || 1 });
                                if (isVisible && currentCandleData.length > 0) {
                                    maSeriesArr[i].setData(calculateSMA(currentCandleData, s.period));
                                } else if (!isVisible) {
                                    maSeriesArr[i].setData([]);
                                }
                            });
                        } else {
                            maSeriesArr.forEach(s => s.applyOptions({ visible: false }));
                        }

                        const showEMA = inds.includes("Exponential Moving Average");
                        showEMAActive = showEMA;
                        const emaSettings = (message.settings && message.settings.emaSettings) || currentEMASettings;
                        if (emaSettings) currentEMASettings = emaSettings;
                        if (showEMA) {
                            currentEMASettings.forEach((s, i) => {
                                const isVisible = s.enabled;
                                emaSeriesArr[i].applyOptions({ visible: isVisible, color: s.color || ['#FCD535','#C056B9','#0ECB81','#3375FF','#FF6838','#00C7D8','#8B5CF6','#F97316','#10B981','#EF4444'][i], lineWidth: s.width || 1 });
                                if (isVisible && currentCandleData.length > 0) {
                                    emaSeriesArr[i].setData(calculateEMA(currentCandleData, s.period));
                                } else if (!isVisible) {
                                    emaSeriesArr[i].setData([]);
                                }
                            });
                            emaSeries.applyOptions({ visible: false });
                        } else {
                            emaSeriesArr.forEach(s => s.applyOptions({ visible: false }));
                            emaSeries.applyOptions({ visible: false });
                        }

                        const showSAR = inds.includes("SAR");
                        sarBullSeries.applyOptions({ visible: showSAR });
                        sarBearSeries.applyOptions({ visible: showSAR });

                        const showAVL = inds.includes("AVL");
                        avlSeries.applyOptions({ visible: showAVL });

                        const showSUPER = inds.includes("SUPER");
                        const superSet = (message.settings && message.settings.superSettings) || currentSuperSettings;
                        if (superSet) currentSuperSettings = superSet;
                        superUpSeries.applyOptions({ visible: showSUPER && currentSuperSettings.upEnabled, lineWidth: currentSuperSettings.upWidth });
                        superDownSeries.applyOptions({ visible: showSUPER && currentSuperSettings.downEnabled, lineWidth: currentSuperSettings.downWidth });
                        
                        // Toggle Volume pane (chart2)
                        var showVol = inds.includes("Volume");
                        setPaneVisible(document.getElementById('chart2'), chart2, showVol);
                        
                        const volSet = (message.settings && message.settings.volSettings) || currentVolSettings;
                        if (volSet) {
                            if (currentVolSettings.ma1Period !== volSet.ma1Period || currentVolSettings.ma2Period !== volSet.ma2Period) {
                                volMA5Series.setData(calculateVolSMA(currentVolumeData, volSet.ma1Period));
                                volMA10Series.setData(calculateVolSMA(currentVolumeData, volSet.ma2Period));
                                const vMA5 = calculateVolSMA(currentVolumeData, volSet.ma1Period);
                                if(vMA5.length > 0) latestVolMA5 = vMA5[vMA5.length - 1];
                                const vMA10 = calculateVolSMA(currentVolumeData, volSet.ma2Period);
                                if(vMA10.length > 0) latestVolMA10 = vMA10[vMA10.length - 1];
                            }
                            currentVolSettings = volSet;
                            
                            const updatedVolumeData = currentVolumeData.map(v => {
                                const isUp = v.color === '#0ECB81' || v.color === '#02C076' || v.color === 'rgba(14, 203, 129, 0.3)';
                                let newColor = isUp ? '#0ECB81' : '#F6465D';
                                if (isUp && currentVolSettings.longStyle === 'Hollow') newColor = 'rgba(14, 203, 129, 0.3)';
                                if (!isUp && currentVolSettings.shortStyle === 'Hollow') newColor = 'rgba(246, 70, 93, 0.3)';
                                return { ...v, color: newColor };
                            });
                            volumeSeries.setData(updatedVolumeData);
                            
                            volMA5Series.applyOptions({ visible: showVol && currentVolSettings.ma1Enabled, lineWidth: currentVolSettings.ma1Width });
                            volMA10Series.applyOptions({ visible: showVol && currentVolSettings.ma2Enabled, lineWidth: currentVolSettings.ma2Width });
                        }

                        // Toggle RSI pane
                        var showRSI = inds.includes("Relative Strength Index");
                        setPaneVisible(document.getElementById('chartRSI'), chartRSI, showRSI);

                        // Toggle MACD pane
                        var showMACD = inds.includes("MACD");
                        setPaneVisible(document.getElementById('chartMACD'), chartMACD, showMACD);

                        // Toggle Williams %R pane (chart3)
                        var showWR = inds.includes("WR");
                        setPaneVisible(document.getElementById('chart3'), chart3, showWR);

                        // Toggle OBV pane (chart4)
                        var showOBV = inds.includes("OBV");
                        setPaneVisible(document.getElementById('chart4'), chart4, showOBV);

                        // Toggle KDJ pane
                        var showKDJ = inds.includes("KDJ");
                        setPaneVisible(document.getElementById('chartKDJ'), chartKDJ, showKDJ);

                        // Toggle StochRSI pane
                        var showStochRSI = inds.includes("StochRSI");
                        setPaneVisible(document.getElementById('chartStochRSI'), chartStochRSI, showStochRSI);

                        // Toggle ATR pane
                        var showATR = inds.includes("ATR");
                        setPaneVisible(document.getElementById('chartATR'), chartATR, showATR);

                    } else if (message.type === 'updateSettings') {
                        if (message.settings.maSettings) currentMASettings = message.settings.maSettings;
                        if (message.settings.emaSettings) currentEMASettings = message.settings.emaSettings;
                        if (message.settings.bollSettings) currentBollSettings = message.settings.bollSettings;
                        if (message.settings.macdSettings) currentMacdSettings = message.settings.macdSettings;
                        if (message.settings.rsiSettings) currentRsiSettings = message.settings.rsiSettings;
                        if (message.settings.kdjSettings) currentKdjSettings = message.settings.kdjSettings;
                        if (message.settings.sarSettings) currentSarSettings = message.settings.sarSettings;
                        if (message.settings.volSettings) currentVolSettings = message.settings.volSettings;
                        if (message.settings.superSettings) currentSuperSettings = message.settings.superSettings;
                        if (message.settings.obvSettings) currentObvSettings = message.settings.obvSettings;
                        if (message.settings.wrSettings) currentWrSettings = message.settings.wrSettings;
                        if (message.settings.stochRsiSettings) currentStochRsiSettings = message.settings.stochRsiSettings;
                        if (message.settings.atrSettings) currentAtrSettings = message.settings.atrSettings;
                        if (message.settings.avlSettings) currentAvlSettings = message.settings.avlSettings;
                        
                        updateMainSeriesData();
                        
                        const showBB = activeInds.includes("Bollinger Bands");
                        bbUpperSeries.applyOptions({ visible: showBB, lineWidth: currentBollSettings.width || 1, color: currentBollSettings.upperColor || '#FCD535' });
                        bbMiddleSeries.applyOptions({ visible: showBB, lineWidth: currentBollSettings.width || 1, color: currentBollSettings.midColor || '#C056B9', lineStyle: 0 });
                        bbLowerSeries.applyOptions({ visible: showBB, lineWidth: currentBollSettings.width || 1, color: currentBollSettings.lowerColor || '#8A2BE2' });
                        
                        const showSUPER = activeInds.includes("SUPER");
                        superUpSeries.applyOptions({ visible: showSUPER && currentSuperSettings.upEnabled, lineWidth: currentSuperSettings.upWidth || 2, color: currentSuperSettings.upColor || '#0ECB81' });
                        superDownSeries.applyOptions({ visible: showSUPER && currentSuperSettings.downEnabled, lineWidth: currentSuperSettings.downWidth || 2, color: currentSuperSettings.downColor || '#F6465D' });
                        
                        const showVol = activeInds.includes("Volume");
                        volMA5Series.applyOptions({ visible: showVol && currentVolSettings.ma1Enabled, lineWidth: currentVolSettings.ma1Width, color: currentVolSettings.ma1Color || '#FCD535' });
                        volMA10Series.applyOptions({ visible: showVol && currentVolSettings.ma2Enabled, lineWidth: currentVolSettings.ma2Width, color: currentVolSettings.ma2Color || '#C056B9' });

                        const showSAR = activeInds.includes("SAR");
                        sarBullSeries.applyOptions({ visible: showSAR, color: currentSarSettings.bullColor || '#0ECB81' });
                        sarBearSeries.applyOptions({ visible: showSAR, color: currentSarSettings.bearColor || '#F6465D' });

                    } else if (message.type === 'changeChartType') {
                        currentChartType = message.chartType;
                        createMainSeries(currentChartType);
                        updateMainSeriesData();
                    } else if (message.type === 'changeTheme') {
                        const isLight = message.theme === 'light';
                        const bg = message.bg || (isLight ? '#FFFFFF' : '#000000');
                        const text = message.text || (isLight ? '#1E2329' : '#848E9C');
                        currentTextPrimary = isLight ? '#1E2329' : '#EAECEF';
                        const border = message.border || (isLight ? '#EAECEF' : '#2B3139');
                        const gridColor = isLight ? 'rgba(43, 49, 57, 0.06)' : 'rgba(234, 236, 239, 0.06)';
                        const opts = {
                            layout: { background: { type: 'solid', color: 'transparent' }, textColor: text },
                            grid: { vertLines: { color: gridColor }, horzLines: { color: gridColor } },
                            rightPriceScale: { borderColor: border }
                        };
                        chart1.applyOptions(opts);
                        chart2.applyOptions(opts);
                        chart3.applyOptions(opts);
                        chart4.applyOptions(opts);
                        chartRSI.applyOptions(opts);
                        chartMACD.applyOptions(opts);
                        document.body.style.backgroundColor = 'transparent';
                        document.getElementById('chart2').style.borderTop = '1px solid ' + border;
                        document.getElementById('chart3').style.borderTop = '1px solid ' + border;
                        document.getElementById('chart4').style.borderTop = '1px solid ' + border;
                    } else if (message.type === 'gotoDate') {
                        const targetTime = message.time;
                        let closestIdx = 0;
                        let minDiff = Infinity;
                        for (let i = 0; i < currentCandleData.length; i++) {
                            const diff = Math.abs(currentCandleData[i].time - targetTime);
                            if (diff < minDiff) {
                                minDiff = diff;
                                closestIdx = i;
                            }
                        }
                        if (currentCandleData.length > 0) {
                            const fromIdx = Math.max(0, closestIdx - 40);
                            const toIdx = Math.min(currentCandleData.length - 1, closestIdx + 40);
                            chart1.timeScale().setVisibleRange({
                                from: currentCandleData[fromIdx].time,
                                to: currentCandleData[toIdx].time
                            });
                        }
                    } else if (message.type === 'takeScreenshot') {
                        var paneIds = ['chart1', 'chart2', 'chart3', 'chart4', 'chartRSI', 'chartMACD', 'chartKDJ', 'chartStochRSI', 'chartATR'];
                        var paneCharts = [chart1, chart2, chart3, chart4, chartRSI, chartMACD, chartKDJ, chartStochRSI, chartATR];
                        
                        var visibleCanvases = [];
                        var totalHeight = 0;
                        var totalWidth = 0;
                        for(var i = 0; i < paneIds.length; i++) {
                            var el = document.getElementById(paneIds[i]);
                            if (el && el.style.display !== 'none' && paneCharts[i]) {
                                try {
                                    var c = paneCharts[i].takeScreenshot();
                                    if(c && c.height > 0) {
                                        visibleCanvases.push(c);
                                        totalHeight += c.height;
                                        if (c.width > totalWidth) totalWidth = c.width;
                                    }
                                } catch (e) {}
                            }
                        }
                        
                        if (visibleCanvases.length > 0) {
                            var master = document.createElement('canvas');
                            master.width = totalWidth;
                            master.height = totalHeight;
                            var ctx = master.getContext('2d');
                            
                            var yOffset = 0;
                            for (var i = 0; i < visibleCanvases.length; i++) {
                                ctx.drawImage(visibleCanvases[i], 0, yOffset);
                                yOffset += visibleCanvases[i].height;
                            }
                            
                            // Draw Header Text
                            if (message.symbol) {
                                ctx.font = 'bold 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
                                ctx.fillStyle = message.isLight ? '#1E2329' : '#EAECEF';
                                var pct = parseFloat(message.changePercent);
                                var pctStr = (pct > 0 ? '+' : '') + pct.toFixed(2) + '%';
                                var headerText = message.symbol + ' • ' + message.interval + '    ' + message.price + '  (' + pctStr + ')';
                                ctx.fillText(headerText, 16, 28);
                                
                                ctx.font = 'bold 36px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
                                ctx.fillStyle = message.isLight ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.04)';
                                ctx.textAlign = 'center';
                                ctx.textBaseline = 'middle';
                                // ctx.fillText('BitZup', totalWidth / 2, totalHeight / 2);
                            }

                            var dataUrl = master.toDataURL('image/png');
                            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'screenshot_result', data: dataUrl }));
                        }
                    }
                } catch (err) {
                    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'error', message: err.toString(), stack: err.stack }));
                }
            };

            if (window.ReactNativeWebView) {
                document.addEventListener('message', handleMessage);
                window.addEventListener('message', handleMessage);
            }

            // Create an empty series instantly so the grid and axes render before data arrives
            createMainSeries('Candles');

        } catch (e) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'error', message: e.toString(), stack: e.stack }));
        }
    </script>
</body>
</html>
`;
};

const BinanceChart = ({ navigation, route, initialSymbol = 'BTCUSDT', embedMode = false, embedSymbol = '', embedDisplaySymbol = '', embedTheme = '', setScrollEnabled = null, priceDecimal = 2, onSelectSymbol, onPriceUpdate, interval = '15m' }: any) => {
    const insets = useSafeAreaInsets();
    const safePriceDecimal = (priceDecimal !== undefined && priceDecimal !== null && !isNaN(Number(priceDecimal)) && priceDecimal !== '') ? Number(priceDecimal) : 2;

    const symbol = embedMode ? embedSymbol : (route?.params?.symbol || initialSymbol || 'BTCUSDT');
    const displaySymbol = embedMode && embedDisplaySymbol ? embedDisplaySymbol : symbol.replace('USDT', '/USDT');
    const binanceWsSymbol = symbol.toLowerCase();

    const [activeInterval, setActiveInterval] = useState(interval ? interval.toLowerCase() : '15m');

    useEffect(() => {
        if (interval && interval.toLowerCase() !== activeInterval.toLowerCase()) {
            setActiveInterval(interval.toLowerCase());
            changeChartState({ interval: interval.toLowerCase() });
        }
    }, [interval]);

    const [favorites, setFavorites] = useState(['15m', '1h', '4h', '1d']);
    const [chartReady, setChartReady] = useState(false);
    const [loadingData, setLoadingData] = useState(false);
    const [moreModalVisible, setMoreModalVisible] = useState(false);
    const [chartTypeModalVisible, setChartTypeModalVisible] = useState(false);
    const [selectedChartType, setSelectedChartType] = useState('Candles');
    const [chartTheme, setChartTheme] = useState('dark');
    const webviewRef = useRef(null);
    const wsRef = useRef(null);
    const viewShotRef = useRef(null);

    const [indicatorsModalVisible, setIndicatorsModalVisible] = useState(false);
    const [snapshotModalVisible, setSnapshotModalVisible] = useState(false);
    const [capturedChartOverlay, setCapturedChartOverlay] = useState(null);
    const [gotoDateModalVisible, setGotoDateModalVisible] = useState(false);
    const [selectedGotoDate, setSelectedGotoDate] = useState(new Date());
    const [showPicker, setShowPicker] = useState(false);
    const [pickerMode, setPickerMode] = useState('date');
    const [searchQuery, setSearchQuery] = useState('');
    const [activeIndicators, setActiveIndicators] = useState(['Simple Moving Average']);

    // Indicator sub-settings
    const DEFAULT_COLORS = ['#FCD535', '#C056B9', '#0ECB81', '#3375FF', '#FF6838', '#00C7D8', '#8B5CF6', '#F97316', '#10B981', '#EF4444'];
    const DEFAULT_MA_SETTINGS = Array.from({ length: 10 }, (_, i) => ({
        enabled: i < 3, period: [7, 25, 99, 5, 10, 20, 50, 100, 200, 30][i], width: 1,
        color: DEFAULT_COLORS[i],
    }));
    const DEFAULT_EMA_SETTINGS = Array.from({ length: 10 }, (_, i) => ({
        enabled: i < 3, period: [7, 20, 99, 5, 10, 30, 50, 100, 200, 14][i], width: 1,
        color: DEFAULT_COLORS[i],
    }));
    const DEFAULT_BOLL_SETTINGS = { period: 20, multiplier: 2, width: 1, upperColor: '#FCD535', midColor: '#C056B9', lowerColor: '#8A2BE2' };
    const DEFAULT_MACD_SETTINGS = {
        fast: 12, slow: 26, signal: 9,
        difEnabled: true, difWidth: 1, difColor: '#FCD535',
        deaEnabled: true, deaWidth: 1, deaColor: '#C056B9',
        macdEnabled: true,
        longGrowStyle: 'Hollow', longGrowColor: '#0ECB81',
        longFallStyle: 'Solid', longFallColor: '#0ECB81',
        shortGrowStyle: 'Hollow', shortGrowColor: '#F6465D',
        shortFallStyle: 'Solid', shortFallColor: '#F6465D'
    };
    const DEFAULT_RSI_SETTINGS = {
        rsi1Enabled: true, period1: 6, width1: 1, color1: '#FCD535',
        rsi2Enabled: true, period2: 14, width2: 1, color2: '#C056B9',
        rsi3Enabled: true, period3: 24, width3: 1, color3: '#0ECB81',
        upperEnabled: true, upperValue: 70, upperWidth: 1, upperColor: '#848E9C',
        lowerEnabled: true, lowerValue: 30, lowerWidth: 1, lowerColor: '#848E9C'
    };
    const DEFAULT_KDJ_SETTINGS = { n: 9, m1: 3, m2: 3 };
    const DEFAULT_SAR_SETTINGS = { step: 0.02, max: 0.2 };
    const DEFAULT_VOL_SETTINGS = { longStyle: 'Solid', shortStyle: 'Solid', ma1Enabled: true, ma1Period: 5, ma1Width: 1, ma2Enabled: true, ma2Period: 10, ma2Width: 1 };
    const DEFAULT_SUPER_SETTINGS = { period: 10, multiplier: 3, upEnabled: true, upWidth: 2, downEnabled: true, downWidth: 2 };

    const [maSettings, setMaSettings] = useState(DEFAULT_MA_SETTINGS);
    const [emaSettings, setEmaSettings] = useState(DEFAULT_EMA_SETTINGS);
    const [bollSettings, setBollSettings] = useState(DEFAULT_BOLL_SETTINGS);
    const [macdSettings, setMacdSettings] = useState(DEFAULT_MACD_SETTINGS);
    const [rsiSettings, setRsiSettings] = useState(DEFAULT_RSI_SETTINGS);
    const [kdjSettings, setKdjSettings] = useState(DEFAULT_KDJ_SETTINGS);
    const [sarSettings, setSarSettings] = useState(DEFAULT_SAR_SETTINGS);
    const [volSettings, setVolSettings] = useState(DEFAULT_VOL_SETTINGS);
    const [obvSettings, setObvSettings] = useState({ obvWidth: 1, obvColor: '#FCD535', maEnabled: false, maPeriod: 7, maWidth: 1, maColor: '#C056B9', emaEnabled: false, emaPeriod: 7, emaWidth: 1, emaColor: '#00C7D8' });
    const [wrSettings, setWrSettings] = useState({ period: 14, width: 1, color: '#FCD535' });
    const [stochRsiSettings, setStochRsiSettings] = useState({ lengthRSI: 14, lengthStoch: 14, smoothK: 3, smoothD: 3, kEnabled: true, kWidth: 1, kColor: '#FCD535', dEnabled: true, dWidth: 1, dColor: '#C056B9' });
    const [atrSettings, setAtrSettings] = useState({ period: 14, width: 1, color: '#FCD535' });
    const [avlSettings, setAvlSettings] = useState({ width: 1, color: '#FF9800' });
    const [subSettingsVisible, setSubSettingsVisible] = useState(false);
    const [selectedSubIndicator, setSelectedSubIndicator] = useState(null);
    // Temp settings for edit (reset/confirm)
    const [tempMaSettings, setTempMaSettings] = useState(DEFAULT_MA_SETTINGS);
    const [tempEmaSettings, setTempEmaSettings] = useState(DEFAULT_EMA_SETTINGS);
    const [tempBollSettings, setTempBollSettings] = useState(DEFAULT_BOLL_SETTINGS);
    const [tempMacdSettings, setTempMacdSettings] = useState(DEFAULT_MACD_SETTINGS);
    const [tempRsiSettings, setTempRsiSettings] = useState(DEFAULT_RSI_SETTINGS);
    const [tempKdjSettings, setTempKdjSettings] = useState(DEFAULT_KDJ_SETTINGS);
    const [tempSarSettings, setTempSarSettings] = useState(DEFAULT_SAR_SETTINGS);
    const [tempVolSettings, setTempVolSettings] = useState(DEFAULT_VOL_SETTINGS);
    const [tempObvSettings, setTempObvSettings] = useState({ obvWidth: 1, obvColor: '#FCD535', maEnabled: false, maPeriod: 7, maWidth: 1, maColor: '#C056B9', emaEnabled: false, emaPeriod: 7, emaWidth: 1, emaColor: '#00C7D8' });
    const [tempWrSettings, setTempWrSettings] = useState({ period: 14, width: 1, color: '#FCD535' });
    const [tempStochRsiSettings, setTempStochRsiSettings] = useState({ lengthRSI: 14, lengthStoch: 14, smoothK: 3, smoothD: 3, kEnabled: true, kWidth: 1, kColor: '#FCD535', dEnabled: true, dWidth: 1, dColor: '#C056B9' });
    const [tempAtrSettings, setTempAtrSettings] = useState({ period: 14, width: 1, color: '#FCD535' });
    const [tempAvlSettings, setTempAvlSettings] = useState({ width: 1, color: '#FF9800' });
    const [superSettings, setSuperSettings] = useState(DEFAULT_SUPER_SETTINGS);
    const [tempSuperSettings, setTempSuperSettings] = useState(DEFAULT_SUPER_SETTINGS);
    const [volDropdown, setVolDropdown] = useState(null);

    useEffect(() => {
        const loadSettings = async () => {
            try {
                const storageKey = embedMode ? 'activeIndicators_embed' : 'activeIndicators';
                const savedIndicators = await AsyncStorage.getItem(storageKey);
                if (savedIndicators) {
                    const parsed = JSON.parse(savedIndicators);
                    if (Array.isArray(parsed) && parsed.length > 0) {
                        const filtered = parsed.filter((i: string) => i !== 'Volume' && i !== 'MACD');
                        setActiveIndicators(filtered.length > 0 ? filtered : ['Simple Moving Average']);
                    } else {
                        setActiveIndicators(['Simple Moving Average']);
                    }
                } else {
                    setActiveIndicators(['Simple Moving Average']);
                }
                const savedInterval = await AsyncStorage.getItem('activeInterval');
                if (savedInterval) {
                    setActiveInterval(savedInterval);
                }
            } catch (e) {
            }
        };
        loadSettings();
    }, [embedMode]);

    useEffect(() => {
        const saveSettings = async () => {
            try {
                const storageKey = embedMode ? 'activeIndicators_embed' : 'activeIndicators';
                await AsyncStorage.setItem(storageKey, JSON.stringify(activeIndicators));
                await AsyncStorage.setItem('activeInterval', activeInterval);
            } catch (e) {
            }
        };
        saveSettings();
    }, [activeIndicators, activeInterval, embedMode]);

    const allIndicatorsList = [
        "52 Week High/Low",
        "Accelerator Oscillator",
        "Accumulation/Distribution",
        "Accumulative Swing Index",
        "Advance/Decline",
        "Arnaud Legoux Moving Average",
        "Aroon",
        "Average Directional Index",
        "Average True Range",
        "Awesome Oscillator",
        "Bollinger Bands",
        "Chaikin Money Flow",
        "Chaikin Oscillator",
        "Chande Momentum Oscillator",
        "Commodity Channel Index",
        "Coppock Curve",
        "Detrended Price Oscillator",
        "Donchian Channels",
        "Ease of Movement",
        "Elder's Force Index",
        "Envelope",
        "Exponential Moving Average",
        "Fisher Transform",
        "Historical Volatility",
        "Hull Moving Average",
        "Ichimoku Cloud",
        "Keltner Channels",
        "Know Sure Thing",
        "Linear Regression",
        "MACD",
        "Mass Index",
        "McGinley Dynamic",
        "Momentum",
        "Money Flow Index",
        "Moving Average",
        "On Balance Volume",
        "Parabolic SAR",
        "Pivot Points Standard",
        "Price Oscillator",
        "Rate of Change",
        "Relative Strength Index",
        "Relative Vigor Index",
        "Simple Moving Average",
        "Smoothed Moving Average",
        "Stochastic",
        "Stochastic RSI",
        "SuperTrend",
        "Technical Ratings",
        "TRIX",
        "True Strength Index",
        "Ultimate Oscillator",
        "Volume Oscillator",
        "VWAP",
        "Williams %R",
        "Woodies CCI",
        "Zig Zag"
    ];

    const filteredIndicators = allIndicatorsList.filter(ind => ind.toLowerCase().includes(searchQuery.toLowerCase()));

    const toggleIndicator = (item) => {
        setActiveIndicators(prev =>
            prev.includes(item) ? prev.filter(i => i !== item) : [...prev, item]
        );
    };

    const [history, setHistory] = useState([]);
    const [future, setFuture] = useState([]);

    const changeChartState = (updates) => {
        const newInterval = updates.interval || activeInterval;
        const newType = updates.type || selectedChartType;
        if (newInterval === activeInterval && newType === selectedChartType) return;

        setHistory(prev => [...prev, { interval: activeInterval, type: selectedChartType }]);
        setFuture([]);
        if (updates.interval) setActiveInterval(updates.interval);
        if (updates.type) setSelectedChartType(updates.type);
    };

    const handleUndo = () => {
        if (history.length === 0) return;
        const lastState = history[history.length - 1];
        setFuture(prev => [{ interval: activeInterval, type: selectedChartType }, ...prev]);
        setHistory(prev => prev.slice(0, -1));
        setActiveInterval(lastState.interval);
        setSelectedChartType(lastState.type);
    };

    const handleRedo = () => {
        if (future.length === 0) return;
        const nextState = future[0];
        setHistory(prev => [...prev, { interval: activeInterval, type: selectedChartType }]);
        setFuture(prev => prev.slice(1));
        setActiveInterval(nextState.interval);
        setSelectedChartType(nextState.type);
    };

    const ToolIcon = ({ type, color }) => {
        const size = 18;
        const strokeWidth = 1.5;

        switch (type) {
            case 'undo':
                return (
                    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
                        <Path d="M3 7v6h6" />
                        <Path d="M21 17a9 9 0 00-9-9 9 9 0 00-6 2.3L3 13" />
                    </Svg>
                );
            case 'redo':
                return (
                    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
                        <Path d="M21 7v6h-6" />
                        <Path d="M3 17a9 9 0 019-9 9 9 0 016 2.3l3 2.7" />
                    </Svg>
                );
            case 'settings':
                return (
                    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
                        <Circle cx="12" cy="12" r="3" />
                        <Path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z" />
                    </Svg>
                );
            case 'fullscreen':
                return (
                    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
                        <Path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
                    </Svg>
                );
            case 'camera':
                return (
                    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
                        <Path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                        <Circle cx="12" cy="13" r="4" />
                    </Svg>
                );
            default:
                return null;
        }
    };

    const ChartIcon = ({ type, color }) => {
        const size = 20;
        const strokeWidth = 1.5;

        switch (type) {
            case 'Bars':
                return (
                    <Svg width={size} height={size} viewBox="0 0 24 24">
                        <Path d="M7 4V20 M4 8h3 M7 16h3 M12 8v12 M9 12h3 M12 18h3 M17 4v16 M14 8h3 M17 16h3" stroke={color} strokeWidth={strokeWidth} fill="none" />
                    </Svg>
                );
            case 'Candles':
                return (
                    <Svg width={size} height={size} viewBox="0 0 24 24">
                        <Path d="M7 2v20 M17 2v20" stroke={color} strokeWidth={strokeWidth} />
                        <Rect x="4" y="6" width="6" height="8" fill={color} />
                        <Rect x="14" y="10" width="6" height="8" fill="none" stroke={color} strokeWidth={strokeWidth} />
                    </Svg>
                );
            case 'Hollow candles':
                return (
                    <Svg width={size} height={size} viewBox="0 0 24 24">
                        <Path d="M7 2v20 M17 2v20" stroke={color} strokeWidth={strokeWidth} />
                        <Rect x="4" y="6" width="6" height="8" fill="none" stroke={color} strokeWidth={strokeWidth} />
                        <Rect x="14" y="10" width="6" height="8" fill="none" stroke={color} strokeWidth={strokeWidth} />
                    </Svg>
                );
            case 'HLC bars':
                return (
                    <Svg width={size} height={size} viewBox="0 0 24 24">
                        <Path d="M7 4V20 M7 16h3 M12 8v12 M12 18h3 M17 4v16 M17 16h3" stroke={color} strokeWidth={strokeWidth} fill="none" />
                    </Svg>
                );
            case 'Line':
                return (
                    <Svg width={size} height={size} viewBox="0 0 24 24">
                        <Path d="M2 18 L8 10 L14 14 L22 4" stroke={color} strokeWidth={strokeWidth} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                    </Svg>
                );
            case 'Line with markers':
                return (
                    <Svg width={size} height={size} viewBox="0 0 24 24">
                        <Path d="M2 18 L8 10 L14 14 L22 4" stroke={color} strokeWidth={strokeWidth} fill="none" />
                        <Circle cx="8" cy="10" r="2" fill={color} />
                        <Circle cx="14" cy="14" r="2" fill={color} />
                        <Circle cx="22" cy="4" r="2" fill={color} />
                    </Svg>
                );
            case 'Step line':
                return (
                    <Svg width={size} height={size} viewBox="0 0 24 24">
                        <Path d="M2 18 H8 V10 H14 V14 H22 V4" stroke={color} strokeWidth={strokeWidth} fill="none" />
                    </Svg>
                );
            case 'Area':
            case 'HLC area':
                return (
                    <Svg width={size} height={size} viewBox="0 0 24 24">
                        <Path d="M2 18 L8 10 L14 14 L22 4 L22 22 L2 22 Z" fill={color} opacity="0.3" />
                        <Path d="M2 18 L8 10 L14 14 L22 4" stroke={color} strokeWidth={strokeWidth} fill="none" />
                    </Svg>
                );
            case 'Baseline':
                return (
                    <Svg width={size} height={size} viewBox="0 0 24 24">
                        <Path d="M2 12 H22" stroke={color} strokeWidth={strokeWidth} strokeDasharray="2,2" />
                        <Path d="M2 12 L8 6 L14 14 L22 8" stroke={color} strokeWidth={strokeWidth} fill="none" />
                    </Svg>
                );
            case 'Columns':
                return (
                    <Svg width={size} height={size} viewBox="0 0 24 24">
                        <Rect x="4" y="10" width="4" height="10" fill={color} />
                        <Rect x="10" y="6" width="4" height="14" fill={color} />
                        <Rect x="16" y="12" width="4" height="8" fill={color} />
                    </Svg>
                );
            case 'High-low':
                return (
                    <Svg width={size} height={size} viewBox="0 0 24 24">
                        <Path d="M6 4v16 M12 8v12 M18 2v20" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" />
                    </Svg>
                );
            case 'Heikin Ashi':
                return (
                    <Svg width={size} height={size} viewBox="0 0 24 24">
                        <Path d="M7 2v20 M17 2v20" stroke={color} strokeWidth={strokeWidth} />
                        <Rect x="4" y="8" width="6" height="10" fill={color} />
                        <Rect x="14" y="6" width="6" height="8" fill={color} />
                    </Svg>
                );
            default:
                return <View style={{ width: size, height: size }} />;
        }
    };

    // Live State
    const [ticker, setTicker] = useState({
        price: '--',
        changePercent: '--',
        high: '--',
        low: '--',
        volEth: '--',
        volUsdt: '--',
    });

    const allIntervals = [
        {
            category: 'SECONDS', items: [
                { label: '1 second', short: '1s', value: '1s' },
            ]
        },
        {
            category: 'MINUTES', items: [
                { label: '1 minute', short: '1m', value: '1m' },
                { label: '3 minutes', short: '3m', value: '3m' },
                { label: '5 minutes', short: '5m', value: '5m' },
                { label: '15 minutes', short: '15m', value: '15m' },
                { label: '30 minutes', short: '30m', value: '30m' },
            ]
        },
        {
            category: 'HOURS', items: [
                { label: '1 hour', short: '1h', value: '1h' },
                { label: '4 hours', short: '4h', value: '4h' },
                { label: '6 hours', short: '6h', value: '6h' },
                { label: '12 hours', short: '12h', value: '12h' },
            ]
        },
        {
            category: 'DAYS', items: [
                { label: '1 day', short: 'D', value: '1d' },
                { label: '1 week', short: '1W', value: '1w' },
                { label: '1 month', short: '1M', value: '1M' },
            ]
        }
    ];

    const toggleFavorite = (val) => {
        setFavorites(prev => {
            let newFavs;
            if (prev.includes(val)) {
                newFavs = prev.filter(v => v !== val);
            } else {
                newFavs = [...prev, val];
            }
            const order = allIntervals.flatMap(g => g.items.map(i => i.value));
            return newFavs.sort((a, b) => order.indexOf(a) - order.indexOf(b));
        });
    };

    const stripIntervals = favorites.map(val => {
        let found = null;
        allIntervals.forEach(group => {
            const item = group.items.find(i => i.value === val);
            if (item) found = item;
        });
        return found;
    }).filter(Boolean);

    const getBitZupGranularity = (interval) => {
        const map = {
            '1s': '1min',
            '1m': '1min',
            '3m': '3min',
            '5m': '5min',
            '15m': '15min',
            '30m': '30min',
            '1h': '1h',
            '2h': '1h',
            '4h': '4h',
            '6h': '6h',
            '8h': '6h',
            '12h': '12h',
            '1d': '1day',
            '3d': '3day',
            '1w': '1week',
            '1M': '1M'
        };
        return map[interval] || '15min';
    };

    // Interval durations in seconds
    const INTERVAL_SECONDS_MAP: Record<string, number> = {
        '1m': 60,
        '3m': 180,
        '5m': 300,
        '15m': 900,
        '30m': 1800,
        '1h': 3600,
        '2h': 7200,
        '4h': 14400,
        '6h': 21600,
        '8h': 28800,
        '12h': 43200,
        '1d': 86400,
        '3d': 259200,
        '1w': 604800,
        '1M': 2592000
    };

    // Helper: Parse raw candle item into standardized format
    const parseCandleItem = (item: any) => {
        let time = 0;
        let open = 0, high = 0, low = 0, close = 0, volume = 0, turnover = 0;

        if (Array.isArray(item)) {
            time = parseInt(item[0]);
            if (time > 9999999999) time = Math.floor(time / 1000);
            open = parseFloat(item[1]);
            high = parseFloat(item[2]);
            low = parseFloat(item[3]);
            close = parseFloat(item[4]);
            volume = parseFloat(item[5] || '0');
            turnover = parseFloat(item[7] || item[6] || '0');
        } else if (typeof item === 'object' && item) {
            time = parseInt(item.openTime || item.time || 0);
            if (time > 9999999999) time = Math.floor(time / 1000);
            open = parseFloat(item.open);
            high = parseFloat(item.high);
            low = parseFloat(item.low);
            close = parseFloat(item.close);
            volume = parseFloat(item.volume || '0');
            turnover = parseFloat(item.quoteVolume || '0');
        }

        if (!time || isNaN(close) || isNaN(open)) return null;
        return { time, open, high, low, close, volume, turnover };
    };

    // Helper: Aggregate finer candles (e.g. 15m) into coarser interval (e.g. 1h, 4h, 1d)
    const aggregateCandlesByInterval = (candles: any[], targetInterval: string) => {
        const span = INTERVAL_SECONDS_MAP[targetInterval];
        if (!span || span <= 900) return candles;

        const map = new Map<number, any>();
        candles.forEach(c => {
            const bucketSec = Math.floor(c.time / span) * span;
            if (!map.has(bucketSec)) {
                map.set(bucketSec, {
                    time: bucketSec,
                    open: c.open,
                    high: c.high,
                    low: c.low,
                    close: c.close,
                    volume: c.volume,
                    turnover: c.turnover || 0
                });
            } else {
                const b = map.get(bucketSec)!;
                b.high = Math.max(b.high, c.high);
                b.low = Math.min(b.low, c.low);
                b.close = c.close;
                b.volume += c.volume;
                b.turnover = (b.turnover || 0) + (c.turnover || 0);
            }
        });

        return Array.from(map.values()).sort((a, b) => a.time - b.time);
    };

    const inrRateRef = useRef<number>(95.7);
    const fetchRequestIdRef = useRef<number>(0);

    const resolveInrRate = async () => {
        if (!symbol.endsWith('INR')) return 1;
        try {
            const rateRes = await apiClient.get('/api/admin/rate/USDTINR').then(r => r.data).catch(() => null);
            if (rateRes && (rateRes.parsedRate || rateRes.redisValue)) {
                const parsed = parseFloat(rateRes.parsedRate || rateRes.redisValue);
                if (!isNaN(parsed) && parsed > 0) {
                    inrRateRef.current = parsed;
                }
            }
        } catch (e) { }
        return inrRateRef.current || 95.7;
    };

    const normalizeRawKlineItems = (
        list: any[],
        options: { priceScale?: number; volumeScale?: number; maxTimeMs?: number } = {}
    ) => {
        const priceScale = options.priceScale ?? 1;
        const volumeScale = options.volumeScale ?? 1;
        const maxTimeMs = options.maxTimeMs;
        const parsed: any[] = [];
        list.forEach((item: any) => {
            const p = parseCandleItem(item);
            if (!p) return;
            const itemMs = p.time * 1000;
            if (maxTimeMs !== undefined && itemMs >= maxTimeMs) return;
            if (priceScale !== 1 || volumeScale !== 1) {
                parsed.push({
                    ...p,
                    open: p.open * priceScale,
                    high: p.high * priceScale,
                    low: p.low * priceScale,
                    close: p.close * priceScale,
                    volume: p.volume * volumeScale,
                    turnover: (p.turnover || 0) * (symbol.endsWith('INR') ? inrRateRef.current : 1),
                });
            } else {
                parsed.push(p);
            }
        });
        return parsed;
    };

    const extractSunCryptoKlineList = (json: any): any[] => {
        if (Array.isArray(json)) return json;
        if (json && Array.isArray(json.klines)) return json.klines;
        if (json && json.code === '00000' && Array.isArray(json.data)) return json.data;
        return [];
    };

    const fetchSunCryptoKlinePage = async (
        targetSymbol: string,
        apiInterval: string,
        startTime: number,
        endTime: number,
        limit: number,
        priceScale = 1,
        maxTimeMs?: number
    ): Promise<any[]> => {
        const url = `/api/kline/${targetSymbol}/${apiInterval}?limit=${limit}&startTime=${startTime}&endTime=${endTime}`;
        try {
            let res = await apiClient.get(url);
            let json = res.data;
            if (json && (json.status === 'activating' || json.status === 'warming_up')) {
                await new Promise(resolve => setTimeout(resolve, 1000));
                res = await apiClient.get(url);
                json = res.data;
            }
            const rawList = extractSunCryptoKlineList(json);
            return normalizeRawKlineItems(rawList, { priceScale, maxTimeMs });
        } catch (e) {
            return [];
        }
    };

    // Fetch Historical Data (SunCrypto API only, with startTime & endTime)
    const fetchHistoricalData = async (currentInterval: string) => {
        const reqId = ++fetchRequestIdRef.current;
        loadingMoreHistory.current = false;
        oldestTime.current = null;
        serverAllCandlesRef.current = [];
        setLoadingData(true);
        try {
            // Also fetch 24h ticker for header banner
            apiClient.get(`/api/ticker/${symbol}?type=ticker`)
                .then(res => {
                    const tJson = res.data;
                    const td = (tJson && tJson.data && tJson.data.data) || (tJson && tJson.data) || tJson;
                    if (td && td.lastPrice) {
                        const curSign = getCurrencySign(symbol);
                        const baseVol = parseFloat(td.volume || '0');
                        const quoteVol = parseFloat(td.quoteVolume || '0');
                        setTicker({
                            price: td.lastPrice,
                            changePercent: td.priceChangePercent || '0.00',
                            high: td.highPrice || '--',
                            low: td.lowPrice || '--',
                            volEth: baseVol >= 1000 ? `${(baseVol / 1000).toFixed(2)}K` : baseVol.toFixed(2),
                            volUsdt: quoteVol >= 1e6 ? `${curSign}${(quoteVol / 1e6).toFixed(2)}M` : `${curSign}${quoteVol.toFixed(2)}`,
                        });
                    }
                })
                .catch(() => { });

            const isINR = symbol.endsWith('INR');
            const inrRate = await resolveInrRate();
            if (reqId !== fetchRequestIdRef.current) return;

            const underlyingSymbol = isINR ? symbol.replace('INR', 'USDT') : symbol;
            const apiInterval = currentInterval === '1s' ? '1m' : currentInterval;
            const spanSec = INTERVAL_SECONDS_MAP[apiInterval] || 900;
            const endTime = Date.now();
            const startTime = Math.max(0, endTime - 500 * spanSec * 1000);

            // 1. Primary: SunCrypto API with limit=500, startTime & endTime
            let parsedCandles = await fetchSunCryptoKlinePage(
                symbol,
                apiInterval,
                startTime,
                endTime,
                500
            );

            // 2. If INR pair has very few candles, load underlying USDT from SunCrypto API converted by inrRate
            if (parsedCandles.length < 50 && isINR) {
                const uParsed = await fetchSunCryptoKlinePage(
                    underlyingSymbol,
                    apiInterval,
                    startTime,
                    endTime,
                    500,
                    inrRate
                );
                if (uParsed.length > parsedCandles.length) {
                    parsedCandles = uParsed;
                }
            }

            if (reqId !== fetchRequestIdRef.current) return;

            if (parsedCandles.length > 0) {
                const baseMap = new Map<number, any>();
                parsedCandles.forEach(c => baseMap.set(c.time, c));
                let cleanCandles = Array.from(baseMap.values()).sort((a, b) => a.time - b.time);
                if (cleanCandles.length > 500) {
                    cleanCandles = cleanCandles.slice(cleanCandles.length - 500);
                }

                const allCandleData: any[] = [];
                const allVolumeData: any[] = [];

                cleanCandles.forEach(c => {
                    allCandleData.push({
                        time: c.time,
                        open: c.open,
                        high: c.high,
                        low: c.low,
                        close: c.close,
                        volume: c.volume
                    });
                    allVolumeData.push({
                        time: c.time,
                        value: c.volume,
                        turnover: c.turnover || 0,
                        color: c.close >= c.open ? Colors.green : Colors.red
                    });
                });

                if (allCandleData.length > 0) {
                    oldestTime.current = allCandleData[0].time;
                    lastAggregatedCandleRef.current = { ...allCandleData[allCandleData.length - 1] };
                }

                if (webviewRef.current) {
                    webviewRef.current.postMessage(JSON.stringify({
                        type: 'historical',
                        isLoadMore: false,
                        candleData: allCandleData,
                        volumeData: allVolumeData,
                        symbol: displaySymbol,
                        interval: activeInterval
                    }));
                }
            }
        } catch {
            // Ignore chart historical fetch error
        } finally {
            if (reqId === fetchRequestIdRef.current) {
                setLoadingData(false);
            }
        }
    };

    const fetchMoreHistoricalData = async () => {
        if (loadingMoreHistory.current || !oldestTime.current) return;
        loadingMoreHistory.current = true;
        const reqId = fetchRequestIdRef.current;
        try {
            const currentInterval = activeInterval;
            const apiInterval = currentInterval === '1s' ? '1m' : currentInterval;
            const spanSec = INTERVAL_SECONDS_MAP[apiInterval] || 900;
            const curOldest = oldestTime.current;
            const oldestMs = curOldest * 1000;
            const endTime = oldestMs - 1;
            const lookbackBars = apiInterval === '1M' ? 530 : 500;
            const startTime = Math.max(0, endTime - lookbackBars * spanSec * 1000);
            const isINR = symbol.endsWith('INR');
            const underlyingSymbol = isINR ? symbol.replace('INR', 'USDT') : symbol;
            const inrRate = isINR ? (inrRateRef.current || 95.7) : 1;

            // 1. Primary SunCrypto API with explicit startTime, endTime & limit=500
            let olderCandles = await fetchSunCryptoKlinePage(
                symbol,
                apiInterval,
                startTime,
                endTime,
                500,
                1,
                oldestMs
            );

            // 2. If INR & empty, check underlying USDT on SunCrypto API with startTime & endTime
            if (olderCandles.length === 0 && isINR) {
                olderCandles = await fetchSunCryptoKlinePage(
                    underlyingSymbol,
                    apiInterval,
                    startTime,
                    endTime,
                    500,
                    inrRate,
                    oldestMs
                );
            }

            // 3. Fallback to larger SunCrypto cache window (limit=1500) with startTime & endTime if 500 returned no older items
            if (olderCandles.length === 0) {
                olderCandles = await fetchSunCryptoKlinePage(
                    symbol,
                    apiInterval,
                    startTime,
                    endTime,
                    1500,
                    1,
                    oldestMs
                );
                if (olderCandles.length === 0 && isINR) {
                    olderCandles = await fetchSunCryptoKlinePage(
                        underlyingSymbol,
                        apiInterval,
                        startTime,
                        endTime,
                        1500,
                        inrRate,
                        oldestMs
                    );
                }
            }

            if (reqId !== fetchRequestIdRef.current) return;

            if (olderCandles.length > 0) {
                const baseMap = new Map<number, any>();
                olderCandles.forEach(c => {
                    if (c.time < curOldest) baseMap.set(c.time, c);
                });
                let cleanCandles = Array.from(baseMap.values()).sort((a, b) => a.time - b.time);
                if (cleanCandles.length > 500) {
                    cleanCandles = cleanCandles.slice(cleanCandles.length - 500);
                }

                const candleChunk: any[] = [];
                const volumeChunk: any[] = [];
                cleanCandles.forEach(c => {
                    candleChunk.push({
                        time: c.time,
                        open: c.open,
                        high: c.high,
                        low: c.low,
                        close: c.close,
                        volume: c.volume
                    });
                    volumeChunk.push({
                        time: c.time,
                        value: c.volume,
                        turnover: c.turnover || 0,
                        color: c.close >= c.open ? Colors.green : Colors.red
                    });
                });

                if (candleChunk.length > 0) {
                    oldestTime.current = candleChunk[0].time;
                    if (webviewRef.current) {
                        webviewRef.current.postMessage(JSON.stringify({
                            type: 'historical',
                            isLoadMore: true,
                            candleData: candleChunk,
                            volumeData: volumeChunk
                        }));
                    }
                    return;
                }
            }

            if (webviewRef.current) {
                setTimeout(() => {
                    webviewRef.current?.postMessage(JSON.stringify({ type: 'resetLoadingMore' }));
                }, 600);
            }
        } catch (error) {
            if (webviewRef.current) {
                setTimeout(() => {
                    webviewRef.current?.postMessage(JSON.stringify({ type: 'resetLoadingMore' }));
                }, 600);
            }
        } finally {
            loadingMoreHistory.current = false;
        }
    };

    const wsReconnectTimerRef = useRef(null);
    const wsPingTimerRef = useRef(null);
    const lastAggregatedCandleRef = useRef<any>(null);

    // WebSocket Connection (SunCrypto Futures WS)
    const connectWebSocket = (currentInterval: string) => {
        if (wsReconnectTimerRef.current) {
            clearTimeout(wsReconnectTimerRef.current);
            wsReconnectTimerRef.current = null;
        }
        if (wsPingTimerRef.current) {
            clearInterval(wsPingTimerRef.current);
            wsPingTimerRef.current = null;
        }
        if (wsRef.current) {
            try {
                wsRef.current.onclose = null;
                wsRef.current.close();
            } catch (e) { }
            wsRef.current = null;
        }

        const ws = new WebSocket(WS_BASE_URL || "wss://fpa.suncrypto.in/ws/public");
        wsRef.current = ws;

        // Use 15m stream if current interval is aggregated
        const wsKlineInterval = INTERVAL_SECONDS_MAP[currentInterval] > 900 ? '15m' : currentInterval;

        ws.onopen = () => {
            // Subscribe to kline stream
            ws.send(JSON.stringify({
                type: 'subscribe',
                channel: 'kline',
                symbol: symbol,
                params: { interval: wsKlineInterval, limit: 50 }
            }));
            // Subscribe to ticker stream for live 24h stats
            ws.send(JSON.stringify({
                type: 'subscribe',
                channel: 'ticker',
                symbol: symbol
            }));

            // Heartbeat keep-alive ping every 25 seconds
            if (wsPingTimerRef.current) clearInterval(wsPingTimerRef.current);
            wsPingTimerRef.current = setInterval(() => {
                if (ws && ws.readyState === WebSocket.OPEN) {
                    try {
                        if (typeof (ws as any).ping === 'function') {
                            (ws as any).ping();
                        }
                    } catch (e) { }
                }
            }, 25000);
        };

        let lastTickTime = 0;

        ws.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);

                // Handle Ticker Updates (Live fast price)
                if ((data.type === 'tickerSnapshot' || data.type === 'tickerUpdate') && data.data) {
                    const td = (data.data && data.data.data) || data.data;
                    if (td && td.lastPrice) {
                        const curSign = getCurrencySign(symbol);
                        const baseVol = parseFloat(td.volume || '0');
                        const quoteVol = parseFloat(td.quoteVolume || '0');
                        const livePrice = td.lastPrice;
                        setTicker(prev => ({
                            ...prev,
                            price: livePrice,
                            changePercent: td.priceChangePercent || prev.changePercent,
                            high: td.highPrice || prev.high,
                            low: td.lowPrice || prev.low,
                            volEth: baseVol >= 1000 ? `${(baseVol / 1000).toFixed(2)}K` : baseVol.toFixed(2),
                            volUsdt: quoteVol >= 1e6 ? `${curSign}${(quoteVol / 1e6).toFixed(2)}M` : `${curSign}${quoteVol.toFixed(2)}`,
                        }));
                        onPriceUpdate?.(livePrice, td.priceChangePercent);

                        // Also live-update the current candle close price in chart so chart price and top ticker are 100% matched!
                        const pNum = parseFloat(livePrice);
                        if (!isNaN(pNum) && chartReady && webviewRef.current && lastAggregatedCandleRef.current) {
                            lastAggregatedCandleRef.current.close = pNum;
                            if (pNum > lastAggregatedCandleRef.current.high) lastAggregatedCandleRef.current.high = pNum;
                            if (pNum < lastAggregatedCandleRef.current.low) lastAggregatedCandleRef.current.low = pNum;
                            webviewRef.current.postMessage(JSON.stringify({
                                type: 'tick',
                                candleData: { ...lastAggregatedCandleRef.current },
                                volumeData: {
                                    time: lastAggregatedCandleRef.current.time,
                                    value: lastAggregatedCandleRef.current.volume || 0,
                                    turnover: lastAggregatedCandleRef.current.turnover || 0,
                                    color: lastAggregatedCandleRef.current.close >= lastAggregatedCandleRef.current.open ? Colors.green : Colors.red
                                }
                            }));
                        }
                    }
                }

                // Handle Kline Updates from SunCrypto
                if ((data.type === 'klineSnapshot' || data.type === 'klineUpdate') && data.data) {
                    const k = data.data.current || (data.data.open !== undefined ? data.data : null);
                    if (k && chartReady && webviewRef.current) {
                        const now = Date.now();
                        let rawTime = parseInt(k.openTime || k.time || 0);
                        if (rawTime > 9999999999) rawTime = Math.floor(rawTime / 1000);

                        const span = INTERVAL_SECONDS_MAP[currentInterval] || 900;
                        const candleTime = Math.floor(rawTime / span) * span;

                        const open = parseFloat(k.open);
                        const high = parseFloat(k.high);
                        const low = parseFloat(k.low);
                        const close = parseFloat(k.close);
                        const volume = parseFloat(k.volume || '0');
                        const turnover = parseFloat(k.quoteVolume || '0');

                        // Throttle ticks to max 1 update per 100ms
                        if (now - lastTickTime < 100) {
                            return;
                        }
                        lastTickTime = now;

                        setTicker(prev => ({
                            ...prev,
                            price: close,
                        }));
                        onPriceUpdate?.(String(close));

                        let candleToSend = { time: candleTime, open, high, low, close, volume, turnover };
                        if (span > 900 && lastAggregatedCandleRef.current && lastAggregatedCandleRef.current.time === candleTime) {
                            lastAggregatedCandleRef.current.high = Math.max(lastAggregatedCandleRef.current.high, high);
                            lastAggregatedCandleRef.current.low = Math.min(lastAggregatedCandleRef.current.low, low);
                            lastAggregatedCandleRef.current.close = close;
                            lastAggregatedCandleRef.current.turnover = turnover;
                            candleToSend = { ...lastAggregatedCandleRef.current };
                        } else {
                            lastAggregatedCandleRef.current = { ...candleToSend };
                        }

                        webviewRef.current.postMessage(JSON.stringify({
                            type: 'tick',
                            candleData: candleToSend,
                            volumeData: {
                                time: candleTime,
                                value: volume,
                                turnover: turnover,
                                color: close >= open ? Colors.green : Colors.red
                            }
                        }));
                    }
                }
            } catch (err) { }
        };

        ws.onclose = () => {
            if (wsPingTimerRef.current) {
                clearInterval(wsPingTimerRef.current);
                wsPingTimerRef.current = null;
            }
            if (wsReconnectTimerRef.current) clearTimeout(wsReconnectTimerRef.current);
            wsReconnectTimerRef.current = setTimeout(() => connectWebSocket(currentInterval), 2500);
        };
    };

    useEffect(() => {
        // Initial setup wait for chart to be ready before fetching
        if (chartReady) {
            fetchHistoricalData(activeInterval);
            connectWebSocket(activeInterval);
        }

        // Auto-reconnect when app comes from background or screen is turned back on
        const appStateSub = AppState.addEventListener('change', (nextAppState) => {
            if (nextAppState === 'active' && chartReady) {
                if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
                    fetchHistoricalData(activeInterval);
                    connectWebSocket(activeInterval);
                }
            }
        });

        // Periodic background poll every 10s to ensure candles keep flowing seamlessly even if WS hiccups
        const pollInterval = setInterval(() => {
            if (chartReady) {
                const pollIv = activeInterval === '1s' ? '1m' : activeInterval;
                apiClient.get(`/api/kline/${symbol}/${pollIv}?limit=2`)
                    .then(res => res.data)
                    .then(json => {
                        if (json && Array.isArray(json.klines) && json.klines.length > 0 && webviewRef.current) {
                            const lastK = json.klines[json.klines.length - 1];
                            const p = parseCandleItem(lastK);
                            if (p) {
                                webviewRef.current.postMessage(JSON.stringify({
                                    type: 'tick',
                                    candleData: {
                                        time: p.time,
                                        open: p.open,
                                        high: p.high,
                                        low: p.low,
                                        close: p.close,
                                        volume: p.volume
                                    },
                                    volumeData: {
                                        time: p.time,
                                        value: p.volume,
                                        turnover: p.turnover,
                                        color: p.close >= p.open ? Colors.green : Colors.red
                                    }
                                }));
                            }
                        }
                    })
                    .catch(() => { });
            }
        }, 10000);

        return () => {
            appStateSub.remove();
            clearInterval(pollInterval);
            if (wsReconnectTimerRef.current) {
                clearTimeout(wsReconnectTimerRef.current);
                wsReconnectTimerRef.current = null;
            }
            if (wsPingTimerRef.current) {
                clearInterval(wsPingTimerRef.current);
                wsPingTimerRef.current = null;
            }
            if (wsRef.current) {
                wsRef.current.onclose = null; // Prevent auto-reconnect on unmount
                wsRef.current.close();
                wsRef.current = null;
            }
        };
    }, [activeInterval, chartReady, symbol]);

    useEffect(() => {
        if (chartReady && webviewRef.current) {
            webviewRef.current.postMessage(JSON.stringify({ type: 'changeChartType', chartType: selectedChartType }));
        }
    }, [selectedChartType, chartReady]);

    useEffect(() => {
        if (chartReady && webviewRef.current) {
            webviewRef.current.postMessage(JSON.stringify({
                type: 'setIndicators',
                indicators: activeIndicators,
                settings: { maSettings, emaSettings, bollSettings, macdSettings, rsiSettings, kdjSettings, sarSettings, volSettings, superSettings, obvSettings, wrSettings, stochRsiSettings, atrSettings, avlSettings }
            }));
        }
    }, [activeIndicators, maSettings, emaSettings, bollSettings, macdSettings, rsiSettings, kdjSettings, sarSettings, volSettings, superSettings, obvSettings, wrSettings, stochRsiSettings, atrSettings, avlSettings, chartReady]);

    useEffect(() => {
        if (chartReady && webviewRef.current) {
            webviewRef.current.postMessage(JSON.stringify({
                type: 'config',
                priceDecimal: safePriceDecimal, isINR: symbol.endsWith('INR')
            }));
        }
    }, [safePriceDecimal, symbol, chartReady]);

    useEffect(() => {
        if (webviewRef.current && chartReady) {
            const isLight = embedMode && embedTheme ? embedTheme === 'Light' : chartTheme === 'light';
            const bg = isLight ? '#FFFFFF' : (embedMode ? '#000000' : Colors.bg);
            const textSecondary = isLight ? '#848E9C' : Colors.textSecondary;
            const border = embedMode && embedTheme ? (embedTheme === 'Dark' ? ColorPath.darkgray : '#EAECEF') : (isLight ? '#EAECEF' : Colors.border);

            webviewRef.current.postMessage(JSON.stringify({
                type: 'changeTheme',
                theme: isLight ? 'light' : 'dark',
                bg: bg,
                text: textSecondary,
                border: border
            }));
        }
    }, [chartTheme, embedTheme, embedMode, chartReady]);

    const handleWebviewMessage = (event) => {
        try {
            const data = JSON.parse(event.nativeEvent.data);
            if (data.type === 'ready') {
                setChartReady(true);
                // Always send current indicator state when chart (re)loads
                if (webviewRef.current) {
                    setTimeout(() => {
                        webviewRef.current && webviewRef.current.postMessage(JSON.stringify({
                            type: 'setIndicators',
                            indicators: activeIndicators,
                            settings: { maSettings, emaSettings, bollSettings, macdSettings, rsiSettings, kdjSettings, sarSettings, volSettings, superSettings, obvSettings, wrSettings, stochRsiSettings, atrSettings, avlSettings }
                        }));
                    }, 50);
                }
            } else if (data.type === 'error') {
                // Chart WebView error
            } else if (data.type === 'removeIndicator') {
                setActiveIndicators(prev => prev.filter(i => i !== data.indicator));
            } else if (data.type === 'loadMore') {
                fetchMoreHistoricalData();
            } else if (data.type === 'screenshot_result') {
                const base64Data = data.data.replace('data:image/png;base64,', '').replace('data:image/jpeg;base64,', '');
                if (pendingScreenshotAction.current === 'download') {
                    saveBase64ToGallery(base64Data);
                } else if (pendingScreenshotAction.current === 'copy') {
                    copyBase64ToClipboard(base64Data);
                }
                pendingScreenshotAction.current = null;
            } else if (data.type === 'disable_scroll') {
                if (setScrollEnabled) {
                    setScrollEnabled(false);
                    clearTimeout(scrollLockTimeout.current);
                    scrollLockTimeout.current = setTimeout(() => {
                        setScrollEnabled(true);
                    }, 1500);
                }
            } else if (data.type === 'enable_scroll') {
                if (setScrollEnabled) {
                    setScrollEnabled(true);
                    clearTimeout(scrollLockTimeout.current);
                }
            }
        } catch (e) { }
    };

    const pendingScreenshotAction = useRef(null);
    const scrollLockTimeout = useRef(null);
    const oldestTime = useRef(null);
    const loadingMoreHistory = useRef(false);
    const serverAllCandlesRef = useRef<any[]>([]);

    const saveBase64ToGallery = async (base64Data) => {
        try {
            if (Platform.OS === 'android') {
                const fileName = `BitZup_Chart_${symbol.replace('/', '')}_${Date.now()}.jpg`;
                const destPath = `${RNFS.PicturesDirectoryPath}/${fileName}`;
                await RNFS.writeFile(destPath, base64Data, 'base64');
                if (RNFS.scanFile) {
                    await RNFS.scanFile(destPath);
                }
                Toast.show("Image saved to photos!");
            } else {
                const tempPath = `${RNFS.DocumentDirectoryPath}/temp_chart_${Date.now()}.jpg`;
                await RNFS.writeFile(tempPath, base64Data, 'base64');
                Share.open({
                    url: `file://${tempPath}`,
                    saveToFiles: true,
                });
            }
        } catch (error) {
            Toast.show("Failed to save image");
        }
    };

    const copyBase64ToClipboard = async (base64Data) => {
        try {
            if (Clipboard && Clipboard.setImage) {
                Clipboard.setImage(base64Data);
                Toast.show("Chart copied to clipboard!");
            } else {
                const tempPath = `${RNFS.DocumentDirectoryPath}/temp_chart_${Date.now()}.jpg`;
                await RNFS.writeFile(tempPath, base64Data, 'base64');
                Share.open({
                    url: `file://${tempPath}`,
                    message: `Check out this chart for ${symbol} on BitZup!`,
                });
            }
        } catch (error) {
            Toast.show("Failed to copy image");
        }
    };

    const handleDownloadImage = () => {
        setSnapshotModalVisible(false);
        pendingScreenshotAction.current = 'download';
        if (webviewRef.current) {
            webviewRef.current.postMessage(JSON.stringify({
                type: 'takeScreenshot',
                symbol: displaySymbol,
                interval: activeInterval,
                price: formatPriceStr(ticker.price),
                changePercent: ticker.changePercent,
                isLight: chartTheme === 'light'
            }));
        }
    };

    const handleCopyImage = () => {
        setSnapshotModalVisible(false);
        pendingScreenshotAction.current = 'copy';
        if (webviewRef.current) {
            webviewRef.current.postMessage(JSON.stringify({
                type: 'takeScreenshot',
                symbol: displaySymbol,
                interval: activeInterval,
                price: formatPriceStr(ticker.price),
                changePercent: ticker.changePercent,
                isLight: chartTheme === 'light'
            }));
        }
    };

    const formatPriceStr = (val) => {
        if (val == null || isNaN(val)) return val;
        let str = Number(val).toFixed(10).replace(/0+$/, '').replace(/\.$/, '');
        if (str.indexOf('.') === -1) str += '.00';
        else if (str.split('.')[1].length === 1) str += '0';
        let parts = str.split('.');
        if (symbol.endsWith("INR")) {
            var intPart = parts[0];
            var lastThree = intPart.slice(-3);
            var rest = intPart.slice(0, -3);
            parts[0] = rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + ',' + lastThree : lastThree;
        } else {
            parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
        }
        return parts.join('.');
    };

    const isPriceUp = parseFloat(ticker.changePercent) >= 0;

    // Determine effective theme
    const isLight = embedMode && embedTheme ? embedTheme === 'Light' : chartTheme === 'light';
    const dynamicBg = isLight ? '#FFFFFF' : (embedMode ? '#000000' : Colors.bg);
    const dynamicTextPrimary = isLight ? '#1E2329' : Colors.textPrimary;
    const dynamicTextSecondary = isLight ? '#848E9C' : Colors.textSecondary;
    const dynamicBorder = embedMode && embedTheme ? (embedTheme === 'Dark' ? ColorPath.darkgray : '#EAECEF') : (isLight ? '#EAECEF' : Colors.border);

    // Calculate dynamic height for embed mode based on active sub-indicators
    const SUB_PANE_INDICATORS = [
        'VOL', 'Volume',
        'MACD',
        'RSI', 'Relative Strength Index',
        'KDJ',
        'StochRSI',
        'ATR',
        'OBV',
        'WR', 'Wm %R(14)', 'WmR'
    ];
    const numSubPanes = activeIndicators.filter(ind => SUB_PANE_INDICATORS.includes(ind)).length;

    // Main chart base height: 420px, each sub pane: 135px
    // When 2 or more sub-panes are active, expand height so user can scroll down smoothly to view them all
    const baseMainChartHeight = Math.max(380, Math.round(Dimensions.get('window').height * 0.52));
    const subPaneHeight = 135;
    const embedChartHeight = numSubPanes > 1
        ? baseMainChartHeight + (numSubPanes * subPaneHeight)
        : undefined;

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: dynamicBg }]}>
            <StatusBar barStyle={isLight ? "dark-content" : "light-content"} backgroundColor={dynamicBg} />
            <ViewShot ref={viewShotRef} options={{ format: 'png', quality: 1.0 }} style={{ flex: 1, backgroundColor: dynamicBg }}>
                {/* Header */}
                {!embedMode && (
                    <View style={[styles.header, { backgroundColor: dynamicBg }]}>
                        <View style={styles.headerLeft}>
                            <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 4, marginRight: 12 }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                <Text style={{ color: Colors.textSecondary, fontSize: 24, lineHeight: 24 }}>←</Text>
                            </TouchableOpacity>
                            <View>
                                <TouchableOpacity
                                    onPress={() => onSelectSymbol ? onSelectSymbol() : null}
                                    style={{ flexDirection: 'row', alignItems: 'center' }}
                                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                    <Text style={[styles.headerTitle, { color: Colors.textPrimary, fontSize: 18, fontWeight: 'bold' }]}>{symbol}</Text>
                                    <View style={{ backgroundColor: '#2B3139', borderRadius: 4, paddingHorizontal: 4, paddingVertical: 2, marginLeft: 6, flexDirection: 'row', alignItems: 'center' }}>
                                        <Text style={{ color: Colors.textSecondary, fontSize: 10, fontWeight: '600' }}>Perp</Text>
                                        <Text style={{ color: Colors.textSecondary, fontSize: 8, marginLeft: 2 }}>▼</Text>
                                    </View>
                                </TouchableOpacity>
                                <Text style={[styles.headerSubtitle, { color: Colors.textSecondary, fontSize: 12, marginTop: 2 }]}>Bitcoin</Text>
                            </View>
                        </View>
                        <View style={styles.headerRight}>
                            <TouchableOpacity style={{ padding: 8, marginHorizontal: 4 }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                <Svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={Colors.textPrimary} strokeWidth="2">
                                    <Path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                                </Svg>
                            </TouchableOpacity>
                            <TouchableOpacity style={{ padding: 8, marginLeft: 4 }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                <Svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={Colors.textPrimary} strokeWidth="2">
                                    <Path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                                    <Path d="M13.73 21a2 2 0 0 1-3.46 0" />
                                </Svg>
                            </TouchableOpacity>
                        </View>
                    </View>
                )}

                {/* Top Tabs */}
                {/* <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, borderBottomWidth: 1, borderBottomColor: Colors.border }}>
                <View style={[styles.topTabs, { backgroundColor: dynamicBg, alignItems: 'center' }]}>
                    <Text style={styles.activeTopTab}>Price</Text>
                    <Text style={styles.topTab}>Info</Text>
                    <Text style={styles.topTab}>Data</Text>
                    <Text style={styles.topTab}>Square</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <Text style={styles.topTab}>Trade-X</Text>
                        <View style={{ position: 'absolute', top: -4, right: 12, backgroundColor: ColorPath.lightgreen, borderRadius: 4, paddingHorizontal: 2 }}>
                            <Text style={{ fontSize: 8, color: '#000', fontWeight: 'bold' }}>New</Text>
                        </View>
                    </View>
                </View>
            </ScrollView> */}

                {/* Price Info Banner */}
                {!embedMode && (
                    <View style={[styles.priceBanner, { backgroundColor: dynamicBg }]}>
                        <View style={styles.priceLeft}>
                            <Text style={[styles.largePrice, { color: isPriceUp ? Colors.green : Colors.red, fontSize: 28, lineHeight: 32 }]}>
                                {getCurrencySign(symbol)}{formatSymbolPrice(ticker.price, symbol)}
                            </Text>
                            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 3 }}>
                                <Text style={[styles.fiatPrice, { color: dynamicTextPrimary, fontWeight: 'bold', fontSize: 12 }]}>
                                    {getCurrencySign(symbol)}{formatSymbolPrice(ticker.price, symbol)}
                                </Text>
                                <Text style={[styles.changePercent, { color: isPriceUp ? Colors.green : Colors.red, fontSize: 12 }]}>
                                    {isPriceUp ? '+' : ''}{ticker.changePercent}%
                                </Text>
                            </View>
                        </View>

                        <View style={styles.priceRightGrid}>
                            <View style={styles.statColumn}>
                                <View style={styles.statRow}>
                                    <Text style={[styles.statLabel, { color: dynamicTextSecondary }]}>24h High</Text>
                                    <Text style={[styles.statValue, { color: dynamicTextPrimary }]}>{formatSymbolPrice(ticker.high, symbol)}</Text>
                                </View>
                                <View style={styles.statRow}>
                                    <Text style={[styles.statLabel, { color: dynamicTextSecondary }]}>24h Low</Text>
                                    <Text style={[styles.statValue, { color: dynamicTextPrimary }]}>{formatSymbolPrice(ticker.low, symbol)}</Text>
                                </View>
                                <View style={styles.statRow}>
                                    <Text style={[styles.statLabel, { color: dynamicTextSecondary }]}>24h Vol ({symbol.replace(/USDT|INR/, '')})</Text>
                                    <Text style={[styles.statValue, { color: dynamicTextPrimary }]}>{ticker.volEth}</Text>
                                </View>
                                <View style={styles.statRow}>
                                    <Text style={[styles.statLabel, { color: dynamicTextSecondary }]}>24h Vol ({symbol.endsWith('INR') ? 'INR' : 'USDT'})</Text>
                                    <Text style={[styles.statValue, { color: dynamicTextPrimary }]}>{ticker.volUsdt}</Text>
                                </View>
                            </View>
                        </View>
                    </View>
                )}

                {/* Interval Tabs & Tools */}
                {!embedMode && (
                <View style={[styles.intervalTabs, { backgroundColor: dynamicBg, borderTopWidth: 1, borderTopColor: dynamicBorder, borderBottomWidth: 1, borderBottomColor: dynamicBorder }]}>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ alignItems: 'center' }}>

                        {stripIntervals.map(int => (
                            <TouchableOpacity
                                key={int.value}
                                onPress={() => changeChartState({ interval: int.value })}
                                style={[
                                    styles.intervalContainer,
                                    activeInterval === int.value && { backgroundColor: 'transparent' }
                                ]}
                                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                <Text style={[
                                    styles.intervalText,
                                    { color: dynamicTextSecondary },
                                    activeInterval === int.value && { color: isLight ? '#000000' : Colors.textPrimary, fontWeight: 'bold' }
                                ]}>
                                    {int.short}
                                </Text>
                            </TouchableOpacity>
                        ))}
                        {(() => {
                            const isMoreActive = !favorites.includes(activeInterval);
                            let moreLabel = 'More';
                            if (isMoreActive) {
                                const activeItem = allIntervals.flatMap(g => g.items).find(i => i.value === activeInterval);
                                moreLabel = activeItem ? activeItem.short : 'More';
                            }
                            return (
                                <TouchableOpacity
                                    style={styles.intervalContainer}
                                    onPress={() => setMoreModalVisible(true)}
                                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                    <Text style={[
                                        styles.intervalText,
                                        { color: dynamicTextSecondary },
                                        isMoreActive && { color: isLight ? '#000000' : Colors.textPrimary, fontWeight: 'bold' }
                                    ]}>
                                        {moreLabel} <Text style={{ fontSize: 8 }}>▼</Text>
                                    </Text>
                                </TouchableOpacity>
                            );
                        })()}

                    </ScrollView>

                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <TouchableOpacity style={styles.toolBtn} onPress={() => setChartTypeModalVisible(true)} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                            <ChartIcon type={selectedChartType} color={dynamicTextSecondary} />
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.toolBtn} onPress={() => setIndicatorsModalVisible(true)} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                            <ToolIcon type="settings" color={dynamicTextSecondary} />
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.toolBtn} onPress={() => setSnapshotModalVisible(true)} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                            <Svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={dynamicTextSecondary} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                                <Path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                                <Circle cx="12" cy="13" r="4" />
                            </Svg>
                        </TouchableOpacity>
                    </View>
                </View>
                )}

                {/* Chart Area */}
                <View
                    onStartShouldSetResponderCapture={() => false}
                    style={[
                        styles.chartContainer,
                        {
                            backgroundColor: dynamicBg,
                            borderTopWidth: 1,
                            borderTopColor: dynamicBorder,
                            borderBottomWidth: 1,
                            borderBottomColor: dynamicBorder,
                        },
                        embedChartHeight ? { height: embedChartHeight } : { flex: 1 }
                    ]}
                >

                    {(loadingData || !chartReady) && (
                        <View style={styles.loaderOverlay}>
                            <ActivityIndicator size="small" color={ColorPath.lightgreen} />
                        </View>
                    )}
                    {capturedChartOverlay && (
                        <Image
                            source={{ uri: capturedChartOverlay }}
                            style={[StyleSheet.absoluteFillObject, { zIndex: 999 }]}
                            resizeMode="stretch"
                            onLoad={() => {
                                if (viewShotRef.current) {
                                    viewShotRef.current.capture().then(uri => {
                                        RNFS.readFile(uri, 'base64').then(base64Data => {
                                            if (pendingScreenshotAction.current === 'download') {
                                                saveBase64ToGallery(base64Data);
                                            } else if (pendingScreenshotAction.current === 'copy') {
                                                copyBase64ToClipboard(base64Data);
                                            }
                                            pendingScreenshotAction.current = null;
                                            setCapturedChartOverlay(null);
                                        });
                                    }).catch(err => {
                                        setCapturedChartOverlay(null);
                                    });
                                }
                            }}
                        />
                    )}
                    <WebView
                        key={`${symbol}-${isLight ? 'light' : 'dark'}`}
                        ref={webviewRef}
                        source={{ html: getChartHtml(dynamicBg, dynamicTextPrimary, dynamicTextSecondary, dynamicBorder, embedMode, safePriceDecimal, symbol.endsWith("INR")) }}
                        onMessage={handleWebviewMessage}
                        style={[styles.webview, { backgroundColor: dynamicBg }]}
                        nestedScrollEnabled={true}
                        scrollEnabled={true}
                        bounces={false}
                        originWhitelist={['*']}
                        javaScriptEnabled={true}
                        domStorageEnabled={true}
                        scalesPageToFit={false}
                        setSupportMultipleWindows={false}
                        opaque={false}
                    />
                </View>

                {/* Quick Indicators Bar */}
                <View style={{ flexDirection: 'row', backgroundColor: dynamicBg, paddingVertical: 8, paddingHorizontal: 12, borderTopWidth: 1, borderTopColor: dynamicBorder, borderBottomWidth: 1, borderBottomColor: dynamicBorder }}>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                        {[
                            { label: 'MA', full: 'Simple Moving Average' },
                            { label: 'EMA', full: 'Exponential Moving Average' },
                            { label: 'BOLL', full: 'Bollinger Bands' },
                            { label: 'SAR', full: 'SAR' },
                            { label: 'AVL', full: 'AVL' },
                            { label: 'SUPER', full: 'SUPER' },
                        ].map(({ label, full }) => {
                            const isActive = activeIndicators.includes(full);
                            return (
                                <TouchableOpacity
                                    key={label}
                                    style={{ marginRight: 16 }}
                                    onPress={() => toggleIndicator(full)}
                                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                    <Text style={{ color: isActive ? ColorPath.lightgreen : Colors.textSecondary, fontSize: 12, fontWeight: isActive ? 'bold' : 'normal' }}>{label}</Text>
                                </TouchableOpacity>
                            );
                        })}
                        <View style={{ width: 1, backgroundColor: dynamicBorder, height: 12, marginHorizontal: 8, alignSelf: 'center' }} />
                        {[
                            { label: 'VOL', full: 'Volume' },
                            { label: 'MACD', full: 'MACD' },
                            { label: 'RSI', full: 'Relative Strength Index' },
                            { label: 'KDJ', full: 'KDJ' },
                            { label: 'OBV', full: 'OBV' },
                            { label: 'WR', full: 'WR' },
                            { label: 'StochRSI', full: 'StochRSI' },
                            { label: 'ATR', full: 'ATR' },
                        ].map(({ label, full }) => {
                            const isActive = activeIndicators.includes(full);
                            return (
                                <TouchableOpacity
                                    key={label}
                                    style={{ marginRight: 16 }}
                                    onPress={() => toggleIndicator(full)}
                                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                    <Text style={{ color: isActive ? ColorPath.lightgreen : dynamicTextSecondary, fontSize: 12, fontWeight: isActive ? 'bold' : 'normal' }}>{label}</Text>
                                </TouchableOpacity>
                            );
                        })}
                        <TouchableOpacity style={{ paddingHorizontal: 4 }} onPress={() => setIndicatorsModalVisible(true)} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                            <Svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={dynamicTextSecondary} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <Path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />
                            </Svg>
                        </TouchableOpacity>
                    </ScrollView>
                </View>

                {/* Bottom Actions */}
                {!embedMode && (
                    <View style={styles.bottomBar}>
                        <View style={styles.bottomIcons}>
                            <View style={styles.bottomIconWrap}>
                                <Svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={Colors.textSecondary} strokeWidth="2">
                                    <Circle cx="12" cy="12" r="1" fill={Colors.textSecondary} />
                                    <Circle cx="12" cy="5" r="1" fill={Colors.textSecondary} />
                                    <Circle cx="12" cy="19" r="1" fill={Colors.textSecondary} />
                                </Svg>
                                <Text style={styles.bottomIconText}>More</Text>
                            </View>
                            <View style={styles.bottomIconWrap}>
                                <Svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={Colors.textSecondary} strokeWidth="2">
                                    <Path d="M12 2l9 4v6c0 5.5-4 10-9 10S3 17.5 3 12V6l9-4z" />
                                    <Circle cx="12" cy="12" r="3" />
                                </Svg>
                                <Text style={styles.bottomIconText}>Hub</Text>
                            </View>
                            <View style={styles.bottomIconWrap}>
                                <Svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={Colors.textSecondary} strokeWidth="2">
                                    <Circle cx="12" cy="12" r="10" />
                                    <Path d="M12 8v8M8 12h8" />
                                </Svg>
                                <Text style={styles.bottomIconText}>Spot</Text>
                            </View>
                        </View>
                        <View style={styles.tradeButtons}>
                            <TouchableOpacity style={[styles.tradeBtn, { backgroundColor: Colors.green }]} onPress={() => navigation?.navigate && navigation.navigate('Trade', { symbol, action: 'BUY' })} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                <Text style={styles.tradeBtnText}>Buy / Long</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.tradeBtn, { backgroundColor: Colors.red }]} onPress={() => navigation?.navigate && navigation.navigate('Trade', { symbol, action: 'SELL' })} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                <Text style={styles.tradeBtnText}>Sell / Short</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                )}
            </ViewShot>

            {/* More Intervals Modal */}
            <Modal visible={moreModalVisible} transparent animationType="slide">
                <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setMoreModalVisible(false)}>
                    <View style={[styles.modalContent, { backgroundColor: dynamicBg }]} onStartShouldSetResponder={() => true}>
                        <ScrollView showsVerticalScrollIndicator={true} style={{ flexShrink: 1 }} contentContainerStyle={{ paddingBottom: 40, flexGrow: 1 }}>
                            {allIntervals.map(group => (
                                <View key={group.category}>
                                    <Text style={[styles.modalCategoryTitle, { color: dynamicTextSecondary }]}>{group.category}</Text>
                                    {group.items.map(item => (
                                        <TouchableOpacity
                                            key={item.value}
                                            style={[styles.modalItem, activeInterval === item.value && styles.activeModalItem]}
                                            onPress={() => {
                                                changeChartState({ interval: item.value });
                                                setMoreModalVisible(false);
                                            }}
                                            hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                            <Text style={[styles.modalItemText, { color: dynamicTextPrimary }, activeInterval === item.value && styles.activeModalItemText]}>{item.label}</Text>
                                            <TouchableOpacity onPress={(e) => {
                                                e.stopPropagation();
                                                toggleFavorite(item.value);
                                            }} style={{ padding: 4 }}>
                                                <Text style={{ color: ColorPath.lightgreen, fontSize: 18 }}>
                                                    {favorites.includes(item.value) ? '★' : '☆'}
                                                </Text>
                                            </TouchableOpacity>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            ))}
                        </ScrollView>
                    </View>
                </TouchableOpacity>
            </Modal>

            {/* Snapshot Modal */}
            <Modal visible={snapshotModalVisible} transparent animationType="slide" onRequestClose={() => setSnapshotModalVisible(false)}>
                <TouchableOpacity style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }} onPress={() => setSnapshotModalVisible(false)} activeOpacity={1}>
                    <View style={{ backgroundColor: dynamicBg, paddingBottom: Platform.OS === 'ios' ? 40 : 20, paddingTop: 20, borderTopLeftRadius: 16, borderTopRightRadius: 16 }}>
                        <Text style={{ color: dynamicTextSecondary, fontSize: 12, marginLeft: 20, marginBottom: 16, fontWeight: '600' }}>CHART SNAPSHOT</Text>

                        <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 20 }} onPress={handleDownloadImage} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                            <Svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={dynamicTextPrimary} strokeWidth="1.5">
                                <Path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                <Polyline points="7 10 12 15 17 10" />
                                <Line x1="12" y1="15" x2="12" y2="3" />
                            </Svg>
                            <Text style={{ color: dynamicTextPrimary, fontSize: 16, marginLeft: 16 }}>Download image</Text>
                        </TouchableOpacity>

                        <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 20 }} onPress={handleCopyImage} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                            <Svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={dynamicTextPrimary} strokeWidth="1.5">
                                <Rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                                <Path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                            </Svg>
                            <Text style={{ color: dynamicTextPrimary, fontSize: 16, marginLeft: 16 }}>Copy image</Text>
                        </TouchableOpacity>
                    </View>
                </TouchableOpacity>
            </Modal>

            {/* Chart Type Modal */}
            <Modal visible={chartTypeModalVisible} transparent animationType="slide">
                <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setChartTypeModalVisible(false)}>
                    <TouchableWithoutFeedback>
                        <View style={[styles.modalContent, { backgroundColor: dynamicBg }]}>
                            <ScrollView showsVerticalScrollIndicator={false}>
                                {[
                                    ['Bars', 'Candles', 'Hollow candles', 'HLC bars'],
                                    ['Line', 'Line with markers', 'Step line'],
                                    ['Area', 'HLC area', 'Baseline'],
                                    ['Columns', 'High-low', 'Heikin Ashi']
                                ].map((group, groupIndex) => (
                                    <View key={groupIndex}>
                                        {group.map(item => (
                                            <TouchableOpacity
                                                key={item}
                                                style={[styles.modalItem, selectedChartType === item && styles.activeModalItem]}
                                                onPress={() => {
                                                    changeChartState({ type: item });
                                                    setChartTypeModalVisible(false);
                                                }}
                                                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                                    <View style={{ marginRight: 12, opacity: selectedChartType === item ? 1 : 0.6 }}>
                                                        <ChartIcon type={item} color={selectedChartType === item ? (!isLight ? '#000000' : Colors.textPrimary) : dynamicTextSecondary} />
                                                    </View>
                                                    <Text style={[styles.modalItemText, { color: dynamicTextPrimary }, selectedChartType === item && styles.activeModalItemText]}>
                                                        {item}
                                                    </Text>
                                                </View>
                                                <Text style={{ color: selectedChartType === item ? ColorPath.lightgreen : dynamicTextSecondary, fontSize: 18 }}>
                                                    {selectedChartType === item ? '★' : '☆'}
                                                </Text>
                                            </TouchableOpacity>
                                        ))}
                                        {groupIndex < 3 && <View style={{ height: 1, backgroundColor: dynamicBorder }} />}
                                    </View>
                                ))}
                            </ScrollView>
                        </View>
                    </TouchableWithoutFeedback>
                </TouchableOpacity>
            </Modal>

            {/* Indicators Modal */}
            <Modal
                animationType="slide"
                transparent={false}
                visible={indicatorsModalVisible}
                onRequestClose={() => { setSubSettingsVisible(false); setIndicatorsModalVisible(false); }}
            >
                <SafeAreaView style={{ flex: 1, backgroundColor: !isLight ? '#000000' : '#FFFFFF' }}>
                    <StatusBar barStyle={!isLight ? 'light-content' : 'dark-content'} backgroundColor={!isLight ? '#000000' : '#FFFFFF'} />
                    <View style={{ flex: 1, backgroundColor: !isLight ? '#000000' : '#FFFFFF' }}>
                        <View style={[styles.indicatorModalHeader, { paddingTop: Platform.OS === 'android' ? Math.max(insets.top, 12) : 10, paddingBottom: 14 }]}>
                            <TouchableOpacity onPress={() => { if (subSettingsVisible) { setSubSettingsVisible(false); } else { setIndicatorsModalVisible(false); } }} style={{ padding: 6, marginRight: 8 }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                <ArrowLeft size={22} color={!isLight ? '#EAECEF' : '#1E2329'} />
                            </TouchableOpacity>
                            <Text style={[styles.indicatorModalTitle, { color: !isLight ? '#EAECEF' : '#1E2329', flex: 1 }]}>
                                {subSettingsVisible && selectedSubIndicator
                                    ? selectedSubIndicator + ' - ' + (selectedSubIndicator === 'MA' ? 'Moving Average' : selectedSubIndicator === 'EMA' ? 'Exponential Moving Average' : selectedSubIndicator === 'BOLL' ? 'Bollinger Bands' : selectedSubIndicator === 'MACD' ? 'MACD' : selectedSubIndicator === 'RSI' ? 'Relative Strength Index' : selectedSubIndicator === 'KDJ' ? 'Stochastic Oscillator' : selectedSubIndicator === 'SAR' ? 'Stop and Reverse' : selectedSubIndicator === 'VOL' ? 'Volume' : selectedSubIndicator)
                                    : 'Indicator Settings'}
                            </Text>
                        </View>

                        {!subSettingsVisible ? (
                            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
                                <ScrollView style={{ flex: 1, backgroundColor: !isLight ? '#000000' : '#FFFFFF' }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
                                    <Text style={styles.listSubHeader}>Main Indicators</Text>
                                    {[
                                        { key: 'MA', label: 'MA', desc: 'Moving Average', fullName: 'Simple Moving Average', hasSettings: true },
                                        { key: 'EMA', label: 'EMA', desc: 'Exponential Moving Average', fullName: 'Exponential Moving Average', hasSettings: true },
                                        { key: 'BOLL', label: 'BOLL', desc: 'Bollinger Bands', fullName: 'Bollinger Bands', hasSettings: true },
                                        { key: 'SAR', label: 'SAR', desc: 'Stop and Reverse', fullName: 'SAR', hasSettings: true },
                                        { key: 'AVL', label: 'AVL', desc: 'Average Value Line', fullName: 'AVL', hasSettings: true },
                                        { key: 'SUPER', label: 'SUPER', desc: 'SUPERTREND', fullName: 'SUPER', hasSettings: true },
                                    ].map(item => {
                                        const isActive = activeIndicators.includes(item.fullName);
                                        return (
                                            <View key={item.key} style={[styles.indicatorItem, { paddingVertical: 0 }]}>
                                                <TouchableOpacity style={{ flex: 1, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }} onPress={() => {
                                                    if (item.hasSettings) {
                                                        setSelectedSubIndicator(item.key);
                                                        if (item.key === 'MA') setTempMaSettings(JSON.parse(JSON.stringify(maSettings)));
                                                        else if (item.key === 'EMA') setTempEmaSettings(JSON.parse(JSON.stringify(emaSettings)));
                                                        else if (item.key === 'BOLL') setTempBollSettings({ ...bollSettings });
                                                        else if (item.key === 'SAR') setTempSarSettings({ ...sarSettings });
                                                        else if (item.key === 'AVL') setTempAvlSettings({ ...avlSettings });
                                                        else if (item.key === 'SUPER') setTempSuperSettings({ ...superSettings });
                                                        setSubSettingsVisible(true);
                                                    } else {
                                                        toggleIndicator(item.fullName);
                                                    }
                                                }}
                                                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                    <View>
                                                        <Text style={{ color: isActive ? ColorPath.lightgreen : (!isLight ? '#EAECEF' : '#1E2329'), fontSize: 16, fontWeight: 'bold' }}>{item.label}</Text>
                                                        <Text style={{ color: '#848E9C', fontSize: 12, marginTop: 4 }}>{item.desc}</Text>
                                                    </View>
                                                    {item.hasSettings && <Text style={{ color: '#848E9C', fontSize: 18, paddingHorizontal: 4 }}>›</Text>}
                                                </TouchableOpacity>
                                            </View>
                                        );
                                    })}
                                    <Text style={[styles.listSubHeader, { marginTop: 16 }]}>Sub Indicators</Text>
                                    {[
                                        { key: 'VOL', label: 'VOL', desc: 'Volume', fullName: 'Volume', hasSettings: true },
                                        { key: 'MACD', label: 'MACD', desc: 'Moving Average Convergence Divergence', fullName: 'MACD', hasSettings: true },
                                        { key: 'RSI', label: 'RSI', desc: 'Relative Strength Index', fullName: 'Relative Strength Index', hasSettings: true },
                                        { key: 'KDJ', label: 'KDJ', desc: 'Stochastic Oscillator', fullName: 'KDJ', hasSettings: true },
                                        { key: 'OBV', label: 'OBV', desc: 'On-Balance Volume', fullName: 'OBV', hasSettings: true },
                                        { key: 'WR', label: 'WR', desc: 'Williams %R', fullName: 'Wm %R(14)', hasSettings: true },
                                        { key: 'StochRSI', label: 'StochRSI', desc: 'Stochastic Relative Strength Index', fullName: 'StochRSI', hasSettings: true },
                                        { key: 'ATR', label: 'ATR', desc: 'Average True Range', fullName: 'ATR', hasSettings: true },
                                    ].map(item => {
                                        const isActive = activeIndicators.includes(item.fullName);
                                        return (
                                            <View key={item.key} style={[styles.indicatorItem, { paddingVertical: 0 }]}>
                                                <TouchableOpacity style={{ flex: 1, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }} onPress={() => {
                                                    if (item.hasSettings) {
                                                        setSelectedSubIndicator(item.key);
                                                        if (item.key === 'MACD') setTempMacdSettings({ ...macdSettings });
                                                        else if (item.key === 'RSI') setTempRsiSettings({ ...rsiSettings });
                                                        else if (item.key === 'KDJ') setTempKdjSettings({ ...kdjSettings });
                                                        else if (item.key === 'VOL') setTempVolSettings({ ...volSettings });
                                                        else if (item.key === 'OBV') setTempObvSettings({ ...obvSettings });
                                                        else if (item.key === 'WR') setTempWrSettings({ ...wrSettings });
                                                        else if (item.key === 'StochRSI') setTempStochRsiSettings({ ...stochRsiSettings });
                                                        else if (item.key === 'ATR') setTempAtrSettings({ ...atrSettings });
                                                        setSubSettingsVisible(true);
                                                    } else {
                                                        toggleIndicator(item.fullName);
                                                    }
                                                }}
                                                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                    <View>
                                                        <Text style={{ color: isActive ? ColorPath.lightgreen : (!isLight ? '#EAECEF' : '#1E2329'), fontSize: 16, fontWeight: 'bold' }}>{item.label}</Text>
                                                        <Text style={{ color: '#848E9C', fontSize: 12, marginTop: 4 }}>{item.desc}</Text>
                                                    </View>
                                                    {item.hasSettings && <Text style={{ color: '#848E9C', fontSize: 18, paddingHorizontal: 4 }}>›</Text>}
                                                </TouchableOpacity>
                                            </View>
                                        );
                                    })}
                                </ScrollView>
                            </KeyboardAvoidingView>
                        ) : (
                            <View style={{ flex: 1, backgroundColor: !isLight ? '#000000' : '#FFFFFF' }}>
                                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
                                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 80 }}>

                                        {selectedSubIndicator && (
                                            <TouchableOpacity
                                                style={{ flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}
                                                onPress={() => {
                                                    const allItems = [
                                                        { key: 'MA', fullName: 'Simple Moving Average' },
                                                        { key: 'EMA', fullName: 'Exponential Moving Average' },
                                                        { key: 'BOLL', fullName: 'Bollinger Bands' },
                                                        { key: 'SAR', fullName: 'SAR' },
                                                        { key: 'SUPER', fullName: 'SUPER' },
                                                        { key: 'VOL', fullName: 'Volume' },
                                                        { key: 'MACD', fullName: 'MACD' },
                                                        { key: 'RSI', fullName: 'Relative Strength Index' },
                                                        { key: 'KDJ', fullName: 'KDJ' },
                                                        { key: 'OBV', fullName: 'OBV' },
                                                        { key: 'WR', fullName: 'Wm %R(14)' },
                                                        { key: 'StochRSI', fullName: 'StochRSI' },
                                                        { key: 'ATR', fullName: 'ATR' }
                                                    ];
                                                    const item = allItems.find(i => i.key === selectedSubIndicator);
                                                    if (item) {
                                                        toggleIndicator(item.fullName);
                                                    }
                                                }}
                                                hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                {(() => {
                                                    const allItems = [
                                                        { key: 'MA', fullName: 'Simple Moving Average' },
                                                        { key: 'EMA', fullName: 'Exponential Moving Average' },
                                                        { key: 'BOLL', fullName: 'Bollinger Bands' },
                                                        { key: 'SAR', fullName: 'SAR' },
                                                        { key: 'SUPER', fullName: 'SUPER' },
                                                        { key: 'VOL', fullName: 'Volume' },
                                                        { key: 'MACD', fullName: 'MACD' },
                                                        { key: 'RSI', fullName: 'Relative Strength Index' },
                                                        { key: 'KDJ', fullName: 'KDJ' },
                                                        { key: 'OBV', fullName: 'OBV' },
                                                        { key: 'WR', fullName: 'Wm %R(14)' },
                                                        { key: 'StochRSI', fullName: 'StochRSI' },
                                                        { key: 'ATR', fullName: 'ATR' }
                                                    ];
                                                    const item = allItems.find(i => i.key === selectedSubIndicator);
                                                    const isActive = item ? activeIndicators.includes(item.fullName) : false;
                                                    return (
                                                        <>
                                                            <View style={{ width: 20, height: 20, borderRadius: 4, borderWidth: 1, borderColor: isActive ? 'transparent' : '#848E9C', backgroundColor: isActive ? ColorPath.lightgreen : 'transparent', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                                                                {isActive && <Text style={{ color: '#000000', fontSize: 12, fontWeight: 'bold' }}>✓</Text>}
                                                            </View>
                                                            <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 16, fontWeight: 'bold' }}>Enable {selectedSubIndicator}</Text>
                                                        </>
                                                    );
                                                })()}
                                            </TouchableOpacity>
                                        )}

                                        {(selectedSubIndicator === 'MA' || selectedSubIndicator === 'EMA') && (() => {
                                            const settings = selectedSubIndicator === 'MA' ? tempMaSettings : tempEmaSettings;
                                            const setter = selectedSubIndicator === 'MA' ? setTempMaSettings : setTempEmaSettings;
                                            const prefix = selectedSubIndicator;
                                            return (
                                                <View style={{ paddingHorizontal: 16 }}>
                                                    <View style={{ flexDirection: 'row', paddingHorizontal: 0, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                        <Text style={{ width: 90, color: '#848E9C', fontSize: 12 }}>Index</Text>
                                                        <Text style={{ flex: 1, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Period</Text>
                                                        <Text style={{ width: 90, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Width</Text>
                                                        <Text style={{ width: 90, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Color</Text>
                                                    </View>
                                                    {settings.map((s, i) => (
                                                        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 0, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                            <TouchableOpacity style={{ width: 90, flexDirection: 'row', alignItems: 'center' }} onPress={() => setter(prev => prev.map((p, j) => j === i ? { ...p, enabled: !p.enabled } : p))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                <View style={{ width: 20, height: 20, borderRadius: 4, borderWidth: 1, borderColor: s.enabled ? 'transparent' : '#848E9C', backgroundColor: s.enabled ? !isLight ? '#EAECEF' : '#1E2329' : 'transparent', alignItems: 'center', justifyContent: 'center', marginRight: 8 }}>
                                                                    {s.enabled && <Text style={{ color: !isLight ? '#1E2329' : '#FFF', fontSize: 12, fontWeight: 'bold' }}>✓</Text>}
                                                                </View>
                                                                <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>{prefix}{i + 1}</Text>
                                                            </TouchableOpacity>
                                                            <View style={{ flex: 1, alignItems: 'center' }}>
                                                                <TextInput
                                                                    returnKeyType='done'
                                                                    style={{ backgroundColor: !isLight ? ColorPath.bluedark : ColorPath.lightgray4, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 4, minWidth: 60, textAlign: 'center', color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}
                                                                    keyboardType="numeric"
                                                                    value={String(s.period)}
                                                                    onChangeText={v => { if (v === '') setter(prev => prev.map((p, j) => j === i ? { ...p, period: '' } : p)); else { const n = parseInt(v); if (!isNaN(n)) setter(prev => prev.map((p, j) => j === i ? { ...p, period: n } : p)); } }}
                                                                />
                                                            </View>
                                                            <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
                                                                {[1, 2, 3].map(w => (
                                                                    <TouchableOpacity key={w} onPress={() => setter(prev => prev.map((p, j) => j === i ? { ...p, width: w } : p))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                        <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 4, borderWidth: s.width === w ? 1.5 : 0, borderColor: s.color, backgroundColor: s.width === w ? `${s.color}20` : 'transparent' }}>
                                                                            <View style={{ width: 12, height: w === 1 ? 1 : w === 2 ? 2 : 3, backgroundColor: s.width === w ? s.color : '#848E9C', borderRadius: 1 }} />
                                                                        </View>
                                                                    </TouchableOpacity>
                                                                ))}
                                                            </View>
                                                            <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                                {['#FCD535', '#C056B9', '#0ECB81', '#00C7D8'].map(c => (
                                                                    <TouchableOpacity key={c} onPress={() => setter(prev => prev.map((p, j) => j === i ? { ...p, color: c } : p))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                        <View style={{ width: 14, height: 14, backgroundColor: c, borderRadius: 2, borderWidth: s.color === c ? 2 : 0, borderColor: !isLight ? '#FFF' : '#000', margin: 2 }} />
                                                                    </TouchableOpacity>
                                                                ))}
                                                            </View>
                                                        </View>
                                                    ))}
                                                </View>
                                            );
                                        })()}

                                        {selectedSubIndicator === 'BOLL' && (
                                            <View style={{ padding: 16 }}>
                                                {[{ label: 'Period', key: 'period' }, { label: 'Multiplier', key: 'multiplier' }].map(f => (
                                                    <View key={f.key} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                        <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 15 }}>{f.label}</Text>
                                                        <TextInput
                                                            returnKeyType='done'
                                                            style={{ backgroundColor: !isLight ? ColorPath.bluedark : ColorPath.lightgray4, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 6, minWidth: 70, textAlign: 'center', color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 15 }}
                                                            keyboardType="numeric"
                                                            value={String(tempBollSettings[f.key])}
                                                            onChangeText={v => { if (v === '') setTempBollSettings(prev => ({ ...prev, [f.key]: '' })); else { const n = parseFloat(v); if (!isNaN(n)) setTempBollSettings(prev => ({ ...prev, [f.key]: n })); } }}
                                                        />
                                                    </View>
                                                ))}

                                                <View style={{ flexDirection: 'row', paddingHorizontal: 0, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12 }}>Line</Text>
                                                    <Text style={{ flex: 1, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Width</Text>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Color</Text>
                                                </View>

                                                {[
                                                    { label: 'UP', colorKey: 'upperColor', defaultColor: '#FCD535' },
                                                    { label: 'MB', colorKey: 'midColor', defaultColor: '#C056B9' },
                                                    { label: 'DN', colorKey: 'lowerColor', defaultColor: '#8A2BE2' }
                                                ].map((opt, i) => (
                                                    <View key={opt.label} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 0, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                        <Text style={{ width: 90, color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>{opt.label}</Text>

                                                        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
                                                            {[1, 2, 3].map(w => (
                                                                <TouchableOpacity key={w} onPress={() => setTempBollSettings(prev => ({ ...prev, width: w }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                    <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 4, borderWidth: (tempBollSettings.width || 1) === w ? 1.5 : 0, borderColor: tempBollSettings[opt.colorKey] || opt.defaultColor, backgroundColor: (tempBollSettings.width || 1) === w ? `${tempBollSettings[opt.colorKey] || opt.defaultColor}20` : 'transparent' }}>
                                                                        <View style={{ width: 12, height: w === 1 ? 1 : w === 2 ? 2 : 3, backgroundColor: (tempBollSettings.width || 1) === w ? (tempBollSettings[opt.colorKey] || opt.defaultColor) : '#848E9C', borderRadius: 1 }} />
                                                                    </View>
                                                                </TouchableOpacity>
                                                            ))}
                                                        </View>

                                                        <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                            {['#FCD535', '#C056B9', '#0ECB81', '#00C7D8', '#8A2BE2', '#F6465D'].slice(0, 4).map(c => (
                                                                <TouchableOpacity key={c} onPress={() => setTempBollSettings(prev => ({ ...prev, [opt.colorKey]: c }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                    <View style={{ width: 14, height: 14, backgroundColor: c, borderRadius: 2, borderWidth: (tempBollSettings[opt.colorKey] || opt.defaultColor) === c ? 2 : 0, borderColor: !isLight ? '#FFF' : '#000', margin: 2 }} />
                                                                </TouchableOpacity>
                                                            ))}
                                                        </View>
                                                    </View>
                                                ))}
                                            </View>
                                        )}
                                        {selectedSubIndicator === 'MACD' && (
                                            <View style={{ padding: 16 }}>
                                                {[{ label: 'Short Period', key: 'fast' }, { label: 'Long Period', key: 'slow' }, { label: 'MA Period', key: 'signal' }].map(f => (
                                                    <View key={f.key} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                        <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>{f.label}</Text>
                                                        <TextInput
                                                            returnKeyType='done'
                                                            style={{ backgroundColor: !isLight ? ColorPath.bluedark : ColorPath.lightgray4, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 6, minWidth: 70, textAlign: 'center', color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}
                                                            keyboardType="numeric"
                                                            value={String(tempMacdSettings[f.key])}
                                                            onChangeText={v => { if (v === '') setTempMacdSettings(prev => ({ ...prev, [f.key]: '' })); else { const n = parseInt(v); if (!isNaN(n)) setTempMacdSettings(prev => ({ ...prev, [f.key]: n })); } }}
                                                        />
                                                    </View>
                                                ))}

                                                <View style={{ flexDirection: 'row', paddingHorizontal: 0, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12 }}>Index</Text>
                                                    <Text style={{ flex: 1, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Width</Text>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Color</Text>
                                                </View>

                                                {/* DIF */}
                                                <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 0, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                    <TouchableOpacity style={{ width: 90, flexDirection: 'row', alignItems: 'center' }} onPress={() => setTempMacdSettings(prev => ({ ...prev, difEnabled: prev.difEnabled === false ? true : false }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                        <View style={{ width: 20, height: 20, borderRadius: 4, borderWidth: 1, borderColor: tempMacdSettings.difEnabled !== false ? 'transparent' : '#848E9C', backgroundColor: tempMacdSettings.difEnabled !== false ? !isLight ? '#EAECEF' : '#1E2329' : 'transparent', alignItems: 'center', justifyContent: 'center', marginRight: 8 }}>
                                                            {tempMacdSettings.difEnabled !== false && <Text style={{ color: !isLight ? '#1E2329' : '#FFF', fontSize: 12, fontWeight: 'bold' }}>✓</Text>}
                                                        </View>
                                                        <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>DIF</Text>
                                                    </TouchableOpacity>

                                                    <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
                                                        {[1, 2, 3].map(w => (
                                                            <TouchableOpacity key={w} onPress={() => setTempMacdSettings(prev => ({ ...prev, difWidth: w }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 4, borderWidth: (tempMacdSettings.difWidth || 1) === w ? 1.5 : 0, borderColor: tempMacdSettings.difColor || '#FCD535', backgroundColor: (tempMacdSettings.difWidth || 1) === w ? `${tempMacdSettings.difColor || '#FCD535'}20` : 'transparent' }}>
                                                                    <View style={{ width: 12, height: w === 1 ? 1 : w === 2 ? 2 : 3, backgroundColor: (tempMacdSettings.difWidth || 1) === w ? (tempMacdSettings.difColor || '#FCD535') : '#848E9C', borderRadius: 1 }} />
                                                                </View>
                                                            </TouchableOpacity>
                                                        ))}
                                                    </View>

                                                    <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                        {['#FCD535', '#C056B9', '#0ECB81', '#00C7D8'].map(c => (
                                                            <TouchableOpacity key={c} onPress={() => setTempMacdSettings(prev => ({ ...prev, difColor: c }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                <View style={{ width: 14, height: 14, backgroundColor: c, borderRadius: 2, borderWidth: (tempMacdSettings.difColor || '#FCD535') === c ? 2 : 0, borderColor: !isLight ? '#FFF' : '#000', margin: 2 }} />
                                                            </TouchableOpacity>
                                                        ))}
                                                    </View>
                                                </View>

                                                {/* DEA */}
                                                <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 0, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                    <TouchableOpacity style={{ width: 90, flexDirection: 'row', alignItems: 'center' }} onPress={() => setTempMacdSettings(prev => ({ ...prev, deaEnabled: prev.deaEnabled === false ? true : false }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                        <View style={{ width: 20, height: 20, borderRadius: 4, borderWidth: 1, borderColor: tempMacdSettings.deaEnabled !== false ? 'transparent' : '#848E9C', backgroundColor: tempMacdSettings.deaEnabled !== false ? !isLight ? '#EAECEF' : '#1E2329' : 'transparent', alignItems: 'center', justifyContent: 'center', marginRight: 8 }}>
                                                            {tempMacdSettings.deaEnabled !== false && <Text style={{ color: !isLight ? '#1E2329' : '#FFF', fontSize: 12, fontWeight: 'bold' }}>✓</Text>}
                                                        </View>
                                                        <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>DEA</Text>
                                                    </TouchableOpacity>

                                                    <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
                                                        {[1, 2, 3].map(w => (
                                                            <TouchableOpacity key={w} onPress={() => setTempMacdSettings(prev => ({ ...prev, deaWidth: w }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 4, borderWidth: (tempMacdSettings.deaWidth || 1) === w ? 1.5 : 0, borderColor: tempMacdSettings.deaColor || '#C056B9', backgroundColor: (tempMacdSettings.deaWidth || 1) === w ? `${tempMacdSettings.deaColor || '#C056B9'}20` : 'transparent' }}>
                                                                    <View style={{ width: 12, height: w === 1 ? 1 : w === 2 ? 2 : 3, backgroundColor: (tempMacdSettings.deaWidth || 1) === w ? (tempMacdSettings.deaColor || '#C056B9') : '#848E9C', borderRadius: 1 }} />
                                                                </View>
                                                            </TouchableOpacity>
                                                        ))}
                                                    </View>

                                                    <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                        {['#FCD535', '#C056B9', '#0ECB81', '#00C7D8'].map(c => (
                                                            <TouchableOpacity key={c} onPress={() => setTempMacdSettings(prev => ({ ...prev, deaColor: c }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                <View style={{ width: 14, height: 14, backgroundColor: c, borderRadius: 2, borderWidth: (tempMacdSettings.deaColor || '#C056B9') === c ? 2 : 0, borderColor: !isLight ? '#FFF' : '#000', margin: 2 }} />
                                                            </TouchableOpacity>
                                                        ))}
                                                    </View>
                                                </View>

                                                {/* MACD Header */}
                                                <View style={{ flexDirection: 'row', paddingHorizontal: 0, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                    <TouchableOpacity style={{ width: 90, flexDirection: 'row', alignItems: 'center' }} onPress={() => setTempMacdSettings(prev => ({ ...prev, macdEnabled: prev.macdEnabled === false ? true : false }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                        <View style={{ width: 20, height: 20, borderRadius: 4, borderWidth: 1, borderColor: tempMacdSettings.macdEnabled !== false ? 'transparent' : '#848E9C', backgroundColor: tempMacdSettings.macdEnabled !== false ? !isLight ? '#EAECEF' : '#1E2329' : 'transparent', alignItems: 'center', justifyContent: 'center', marginRight: 8 }}>
                                                            {tempMacdSettings.macdEnabled !== false && <Text style={{ color: !isLight ? '#1E2329' : '#FFF', fontSize: 12, fontWeight: 'bold' }}>✓</Text>}
                                                        </View>
                                                        <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>MACD</Text>
                                                    </TouchableOpacity>
                                                    <Text style={{ flex: 1, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Style</Text>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Color</Text>
                                                </View>

                                                {/* Long/Short Styles */}
                                                {[
                                                    { label: 'Long(Grow)', styleKey: 'longGrowStyle', colorKey: 'longGrowColor', defaultStyle: 'Hollow', defaultColor: '#0ECB81' },
                                                    { label: 'Long(Fall)', styleKey: 'longFallStyle', colorKey: 'longFallColor', defaultStyle: 'Solid', defaultColor: '#0ECB81' },
                                                    { label: 'Short(Grow)', styleKey: 'shortGrowStyle', colorKey: 'shortGrowColor', defaultStyle: 'Hollow', defaultColor: '#F6465D' },
                                                    { label: 'Short(Fall)', styleKey: 'shortFallStyle', colorKey: 'shortFallColor', defaultStyle: 'Solid', defaultColor: '#F6465D' }
                                                ].map((opt, idx) => (
                                                    <View key={opt.label} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF', zIndex: 10 - idx }}>
                                                        <Text style={{ width: 90, color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>{opt.label}</Text>

                                                        <View style={{ flex: 1, alignItems: 'center', zIndex: 10 - idx }}>
                                                            <TouchableOpacity onPress={() => setVolDropdown(volDropdown === opt.styleKey ? null : opt.styleKey)} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: !isLight ? ColorPath.bluedark : ColorPath.lightgray4, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 6, minWidth: 90, justifyContent: 'space-between' }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>{tempMacdSettings[opt.styleKey] || opt.defaultStyle}</Text>
                                                                <Text style={{ color: '#848E9C', fontSize: 10, marginLeft: 8 }}>▼</Text>
                                                            </TouchableOpacity>
                                                            {volDropdown === opt.styleKey && (
                                                                <View style={{ position: 'absolute', top: 38, backgroundColor: !isLight ? '#3B4046' : '#FFFFFF', borderRadius: 6, width: 120, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 5, elevation: 10, paddingVertical: 6, zIndex: 999 }}>
                                                                    <TouchableOpacity style={{ paddingVertical: 10, paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'space-between' }} onPress={() => { setTempMacdSettings(p => ({ ...p, [opt.styleKey]: 'Solid' })); setVolDropdown(null); }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                        <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 14 }}>Solid</Text>
                                                                        {(tempMacdSettings[opt.styleKey] || opt.defaultStyle) === 'Solid' && <Text style={{ color: ColorPath.lightgreen, fontSize: 14, fontWeight: 'bold' }}>✓</Text>}
                                                                    </TouchableOpacity>
                                                                    <TouchableOpacity style={{ paddingVertical: 10, paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'space-between' }} onPress={() => { setTempMacdSettings(p => ({ ...p, [opt.styleKey]: 'Hollow' })); setVolDropdown(null); }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                        <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 14 }}>Hollow</Text>
                                                                        {(tempMacdSettings[opt.styleKey] || opt.defaultStyle) === 'Hollow' && <Text style={{ color: ColorPath.lightgreen, fontSize: 14, fontWeight: 'bold' }}>✓</Text>}
                                                                    </TouchableOpacity>
                                                                </View>
                                                            )}
                                                        </View>

                                                        <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                            {['#0ECB81', '#F6465D', '#FCD535', '#C056B9'].map(c => (
                                                                <TouchableOpacity key={c} onPress={() => setTempMacdSettings(prev => ({ ...prev, [opt.colorKey]: c }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                    <View style={{ width: 14, height: 14, backgroundColor: c, borderRadius: 2, borderWidth: (tempMacdSettings[opt.colorKey] || opt.defaultColor) === c ? 2 : 0, borderColor: !isLight ? '#FFF' : '#000', margin: 2 }} />
                                                                </TouchableOpacity>
                                                            ))}
                                                        </View>
                                                    </View>
                                                ))}
                                            </View>
                                        )}
                                        {selectedSubIndicator === 'RSI' && (
                                            <View style={{ padding: 16 }}>
                                                <View style={{ flexDirection: 'row', paddingHorizontal: 0, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12 }}>Index</Text>
                                                    <Text style={{ flex: 1, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Period</Text>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Width</Text>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Color</Text>
                                                </View>
                                                {[
                                                    { label: 'RSI1', key: 'period1', widthKey: 'width1', colorKey: 'color1', enabledKey: 'rsi1Enabled', defaultColor: '#FCD535', defaultVal: 6 },
                                                    { label: 'RSI2', key: 'period2', widthKey: 'width2', colorKey: 'color2', enabledKey: 'rsi2Enabled', defaultColor: '#C056B9', defaultVal: 14 },
                                                    { label: 'RSI3', key: 'period3', widthKey: 'width3', colorKey: 'color3', enabledKey: 'rsi3Enabled', defaultColor: '#0ECB81', defaultVal: 24 },
                                                    { label: 'Upper', key: 'upperValue', widthKey: 'upperWidth', colorKey: 'upperColor', enabledKey: 'upperEnabled', defaultColor: '#848E9C', defaultVal: 70 },
                                                    { label: 'Lower', key: 'lowerValue', widthKey: 'lowerWidth', colorKey: 'lowerColor', enabledKey: 'lowerEnabled', defaultColor: '#848E9C', defaultVal: 30 }
                                                ].map((opt, i) => (
                                                    <View key={opt.label} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 0, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                        <TouchableOpacity style={{ width: 90, flexDirection: 'row', alignItems: 'center' }} onPress={() => setTempRsiSettings(prev => ({ ...prev, [opt.enabledKey]: prev[opt.enabledKey] === false ? true : false }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                            <View style={{ width: 20, height: 20, borderRadius: 4, borderWidth: 1, borderColor: tempRsiSettings[opt.enabledKey] !== false ? 'transparent' : '#848E9C', backgroundColor: tempRsiSettings[opt.enabledKey] !== false ? !isLight ? '#EAECEF' : '#1E2329' : 'transparent', alignItems: 'center', justifyContent: 'center', marginRight: 8 }}>
                                                                {tempRsiSettings[opt.enabledKey] !== false && <Text style={{ color: !isLight ? '#1E2329' : '#FFF', fontSize: 12, fontWeight: 'bold' }}>✓</Text>}
                                                            </View>
                                                            <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>{opt.label}</Text>
                                                        </TouchableOpacity>

                                                        <View style={{ flex: 1, alignItems: 'center' }}>
                                                            <TextInput
                                                                returnKeyType='done'
                                                                style={{ backgroundColor: !isLight ? ColorPath.bluedark : ColorPath.lightgray4, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 4, minWidth: 60, textAlign: 'center', color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}
                                                                keyboardType="numeric"
                                                                value={String(tempRsiSettings[opt.key] || opt.defaultVal)}
                                                                onChangeText={v => { if (v === '') setTempRsiSettings(prev => ({ ...prev, [opt.key]: '' })); else { const n = parseInt(v); if (!isNaN(n)) setTempRsiSettings(prev => ({ ...prev, [opt.key]: n })); } }}
                                                            />
                                                        </View>

                                                        <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
                                                            {[1, 2, 3].map(w => (
                                                                <TouchableOpacity key={w} onPress={() => setTempRsiSettings(prev => ({ ...prev, [opt.widthKey]: w }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                    <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 4, borderWidth: (tempRsiSettings[opt.widthKey] || 1) === w ? 1.5 : 0, borderColor: tempRsiSettings[opt.colorKey] || opt.defaultColor, backgroundColor: (tempRsiSettings[opt.widthKey] || 1) === w ? `${tempRsiSettings[opt.colorKey] || opt.defaultColor}20` : 'transparent' }}>
                                                                        <View style={{ width: 12, height: w === 1 ? 1 : w === 2 ? 2 : 3, backgroundColor: (tempRsiSettings[opt.widthKey] || 1) === w ? (tempRsiSettings[opt.colorKey] || opt.defaultColor) : '#848E9C', borderRadius: 1 }} />
                                                                    </View>
                                                                </TouchableOpacity>
                                                            ))}
                                                        </View>
                                                        <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                            {['#FCD535', '#C056B9', '#0ECB81', '#00C7D8'].map(c => (
                                                                <TouchableOpacity key={c} onPress={() => setTempRsiSettings(prev => ({ ...prev, [opt.colorKey]: c }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                    <View style={{ width: 14, height: 14, backgroundColor: c, borderRadius: 2, borderWidth: (tempRsiSettings[opt.colorKey] || opt.defaultColor) === c ? 2 : 0, borderColor: !isLight ? '#FFF' : '#000', margin: 2 }} />
                                                                </TouchableOpacity>
                                                            ))}
                                                        </View>
                                                    </View>
                                                ))}
                                            </View>
                                        )}
                                        {selectedSubIndicator === 'OBV' && (
                                            <View style={{ padding: 16 }}>
                                                <View style={{ flexDirection: 'row', paddingHorizontal: 0, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12 }}>Index</Text>
                                                    <Text style={{ flex: 1, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Value</Text>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Width</Text>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Color</Text>
                                                </View>

                                                {/* OBV Line (No period, No checkbox) */}
                                                <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 0, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                    <View style={{ width: 90, flexDirection: 'row', alignItems: 'center' }}>
                                                        <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>OBV</Text>
                                                    </View>
                                                    <View style={{ flex: 1 }} />
                                                    <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
                                                        {[1, 2, 3].map(w => (
                                                            <TouchableOpacity key={`obvWidth-${w}`} onPress={() => setTempObvSettings(prev => ({ ...prev, obvWidth: w }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 4, borderWidth: (tempObvSettings.obvWidth || 1) === w ? 1.5 : 0, borderColor: tempObvSettings.obvColor || '#FCD535', backgroundColor: (tempObvSettings.obvWidth || 1) === w ? `${tempObvSettings.obvColor || '#FCD535'}20` : 'transparent' }}>
                                                                    <View style={{ width: 12, height: w === 1 ? 1 : w === 2 ? 2 : 3, backgroundColor: (tempObvSettings.obvWidth || 1) === w ? (tempObvSettings.obvColor || '#FCD535') : '#848E9C', borderRadius: 1 }} />
                                                                </View>
                                                            </TouchableOpacity>
                                                        ))}
                                                    </View>
                                                    <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                        {['#FCD535', '#C056B9', '#0ECB81', '#00C7D8'].map(c => (
                                                            <TouchableOpacity key={`obvColor-${c}`} onPress={() => setTempObvSettings(prev => ({ ...prev, obvColor: c }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                <View style={{ width: 14, height: 14, backgroundColor: c, borderRadius: 2, borderWidth: (tempObvSettings.obvColor || '#FCD535') === c ? 2 : 0, borderColor: !isLight ? '#FFF' : '#000', margin: 2 }} />
                                                            </TouchableOpacity>
                                                        ))}
                                                    </View>
                                                </View>

                                                {/* MA & EMA */}
                                                {[
                                                    { label: 'MA', key: 'maPeriod', widthKey: 'maWidth', colorKey: 'maColor', enabledKey: 'maEnabled', defaultColor: '#C056B9', defaultVal: 7 },
                                                    { label: 'EMA', key: 'emaPeriod', widthKey: 'emaWidth', colorKey: 'emaColor', enabledKey: 'emaEnabled', defaultColor: '#00C7D8', defaultVal: 7 }
                                                ].map((opt, i) => (
                                                    <View key={opt.label} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 0, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                        <TouchableOpacity style={{ width: 90, flexDirection: 'row', alignItems: 'center' }} onPress={() => setTempObvSettings(prev => ({ ...prev, [opt.enabledKey]: prev[opt.enabledKey] === false ? true : false }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                            <View style={{ width: 20, height: 20, borderRadius: 4, borderWidth: 1, borderColor: tempObvSettings[opt.enabledKey] !== false ? 'transparent' : '#848E9C', backgroundColor: tempObvSettings[opt.enabledKey] !== false ? !isLight ? '#EAECEF' : '#1E2329' : 'transparent', alignItems: 'center', justifyContent: 'center', marginRight: 8 }}>
                                                                {tempObvSettings[opt.enabledKey] !== false && <Text style={{ color: !isLight ? '#1E2329' : '#FFF', fontSize: 12, fontWeight: 'bold' }}>✓</Text>}
                                                            </View>
                                                            <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>{opt.label}</Text>
                                                        </TouchableOpacity>

                                                        <View style={{ flex: 1, alignItems: 'center' }}>
                                                            <TextInput
                                                                returnKeyType='done'
                                                                style={{ backgroundColor: !isLight ? ColorPath.bluedark : ColorPath.lightgray4, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 4, minWidth: 60, textAlign: 'center', color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}
                                                                keyboardType="numeric"
                                                                value={String(tempObvSettings[opt.key] || opt.defaultVal)}
                                                                onChangeText={v => { if (v === '') setTempObvSettings(prev => ({ ...prev, [opt.key]: '' })); else { const n = parseInt(v); if (!isNaN(n)) setTempObvSettings(prev => ({ ...prev, [opt.key]: n })); } }}
                                                            />
                                                        </View>

                                                        <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
                                                            {[1, 2, 3].map(w => (
                                                                <TouchableOpacity key={w} onPress={() => setTempObvSettings(prev => ({ ...prev, [opt.widthKey]: w }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                    <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 4, borderWidth: (tempObvSettings[opt.widthKey] || 1) === w ? 1.5 : 0, borderColor: tempObvSettings[opt.colorKey] || opt.defaultColor, backgroundColor: (tempObvSettings[opt.widthKey] || 1) === w ? `${tempObvSettings[opt.colorKey] || opt.defaultColor}20` : 'transparent' }}>
                                                                        <View style={{ width: 12, height: w === 1 ? 1 : w === 2 ? 2 : 3, backgroundColor: (tempObvSettings[opt.widthKey] || 1) === w ? (tempObvSettings[opt.colorKey] || opt.defaultColor) : '#848E9C', borderRadius: 1 }} />
                                                                    </View>
                                                                </TouchableOpacity>
                                                            ))}
                                                        </View>
                                                        <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                            {['#FCD535', '#C056B9', '#0ECB81', '#00C7D8'].map(c => (
                                                                <TouchableOpacity key={c} onPress={() => setTempObvSettings(prev => ({ ...prev, [opt.colorKey]: c }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                    <View style={{ width: 14, height: 14, backgroundColor: c, borderRadius: 2, borderWidth: (tempObvSettings[opt.colorKey] || opt.defaultColor) === c ? 2 : 0, borderColor: !isLight ? '#FFF' : '#000', margin: 2 }} />
                                                                </TouchableOpacity>
                                                            ))}
                                                        </View>
                                                    </View>
                                                ))}
                                            </View>
                                        )}
                                        {selectedSubIndicator === 'WR' && (
                                            <View style={{ padding: 16 }}>
                                                <View style={{ flexDirection: 'row', paddingHorizontal: 0, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12 }}>Index</Text>
                                                    <Text style={{ flex: 1, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Value</Text>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Width</Text>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Color</Text>
                                                </View>

                                                <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 0, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                    <View style={{ width: 90, flexDirection: 'row', alignItems: 'center' }}>
                                                        <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>WR</Text>
                                                    </View>

                                                    <View style={{ flex: 1, alignItems: 'center' }}>
                                                        <TextInput
                                                            returnKeyType='done'
                                                            style={{ backgroundColor: !isLight ? ColorPath.bluedark : ColorPath.lightgray4, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 4, minWidth: 60, textAlign: 'center', color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}
                                                            keyboardType="numeric"
                                                            value={String(tempWrSettings.period || 14)}
                                                            onChangeText={v => { if (v === '') setTempWrSettings(prev => ({ ...prev, period: '' })); else { const n = parseInt(v); if (!isNaN(n)) setTempWrSettings(prev => ({ ...prev, period: n })); } }}
                                                        />
                                                    </View>

                                                    <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
                                                        {[1, 2, 3].map(w => (
                                                            <TouchableOpacity key={`wrWidth-${w}`} onPress={() => setTempWrSettings(prev => ({ ...prev, width: w }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 4, borderWidth: (tempWrSettings.width || 1) === w ? 1.5 : 0, borderColor: tempWrSettings.color || '#FCD535', backgroundColor: (tempWrSettings.width || 1) === w ? `${tempWrSettings.color || '#FCD535'}20` : 'transparent' }}>
                                                                    <View style={{ width: 12, height: w === 1 ? 1 : w === 2 ? 2 : 3, backgroundColor: (tempWrSettings.width || 1) === w ? (tempWrSettings.color || '#FCD535') : '#848E9C', borderRadius: 1 }} />
                                                                </View>
                                                            </TouchableOpacity>
                                                        ))}
                                                    </View>
                                                    <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                        {['#FCD535', '#C056B9', '#0ECB81', '#00C7D8'].map(c => (
                                                            <TouchableOpacity key={`wrColor-${c}`} onPress={() => setTempWrSettings(prev => ({ ...prev, color: c }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                <View style={{ width: 14, height: 14, backgroundColor: c, borderRadius: 2, borderWidth: (tempWrSettings.color || '#FCD535') === c ? 2 : 0, borderColor: !isLight ? '#FFF' : '#000', margin: 2 }} />
                                                            </TouchableOpacity>
                                                        ))}
                                                    </View>
                                                </View>
                                            </View>
                                        )}
                                        {selectedSubIndicator === 'StochRSI' && (
                                            <View style={{ padding: 16 }}>
                                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 }}>
                                                    <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>Length RSI</Text>
                                                    <TextInput
                                                        returnKeyType='done'
                                                        style={{ backgroundColor: !isLight ? ColorPath.bluedark : ColorPath.lightgray4, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 4, minWidth: 60, textAlign: 'center', color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}
                                                        keyboardType="numeric"
                                                        value={String(tempStochRsiSettings.lengthRSI)}
                                                        onChangeText={v => { if (v === '') setTempStochRsiSettings(prev => ({ ...prev, lengthRSI: '' })); else { const n = parseInt(v); if (!isNaN(n)) setTempStochRsiSettings(prev => ({ ...prev, lengthRSI: n })); } }}
                                                    />
                                                </View>
                                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 }}>
                                                    <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>Length Stoch</Text>
                                                    <TextInput
                                                        returnKeyType='done'
                                                        style={{ backgroundColor: !isLight ? ColorPath.bluedark : ColorPath.lightgray4, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 4, minWidth: 60, textAlign: 'center', color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}
                                                        keyboardType="numeric"
                                                        value={String(tempStochRsiSettings.lengthStoch)}
                                                        onChangeText={v => { if (v === '') setTempStochRsiSettings(prev => ({ ...prev, lengthStoch: '' })); else { const n = parseInt(v); if (!isNaN(n)) setTempStochRsiSettings(prev => ({ ...prev, lengthStoch: n })); } }}
                                                    />
                                                </View>
                                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 }}>
                                                    <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>Smooth K</Text>
                                                    <TextInput
                                                        returnKeyType='done'
                                                        style={{ backgroundColor: !isLight ? ColorPath.bluedark : ColorPath.lightgray4, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 4, minWidth: 60, textAlign: 'center', color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}
                                                        keyboardType="numeric"
                                                        value={String(tempStochRsiSettings.smoothK)}
                                                        onChangeText={v => { if (v === '') setTempStochRsiSettings(prev => ({ ...prev, smoothK: '' })); else { const n = parseInt(v); if (!isNaN(n)) setTempStochRsiSettings(prev => ({ ...prev, smoothK: n })); } }}
                                                    />
                                                </View>
                                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                    <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>Smooth D</Text>
                                                    <TextInput
                                                        returnKeyType='done'
                                                        style={{ backgroundColor: !isLight ? ColorPath.bluedark : ColorPath.lightgray4, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 4, minWidth: 60, textAlign: 'center', color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}
                                                        keyboardType="numeric"
                                                        value={String(tempStochRsiSettings.smoothD)}
                                                        onChangeText={v => { if (v === '') setTempStochRsiSettings(prev => ({ ...prev, smoothD: '' })); else { const n = parseInt(v); if (!isNaN(n)) setTempStochRsiSettings(prev => ({ ...prev, smoothD: n })); } }}
                                                    />
                                                </View>

                                                <View style={{ flexDirection: 'row', paddingHorizontal: 0, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                    <Text style={{ flex: 1, color: '#848E9C', fontSize: 12 }}>Index</Text>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Width</Text>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Color</Text>
                                                </View>

                                                {[
                                                    { label: 'K%', widthKey: 'kWidth', colorKey: 'kColor', enabledKey: 'kEnabled', defaultColor: '#FCD535' },
                                                    { label: 'D%', widthKey: 'dWidth', colorKey: 'dColor', enabledKey: 'dEnabled', defaultColor: '#C056B9' }
                                                ].map((opt) => (
                                                    <View key={opt.label} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 0, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                        <TouchableOpacity style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }} onPress={() => setTempStochRsiSettings(prev => ({ ...prev, [opt.enabledKey]: prev[opt.enabledKey] === false ? true : false }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                            <View style={{ width: 20, height: 20, borderRadius: 4, borderWidth: 1, borderColor: tempStochRsiSettings[opt.enabledKey] !== false ? 'transparent' : '#848E9C', backgroundColor: tempStochRsiSettings[opt.enabledKey] !== false ? !isLight ? '#EAECEF' : '#1E2329' : 'transparent', alignItems: 'center', justifyContent: 'center', marginRight: 8 }}>
                                                                {tempStochRsiSettings[opt.enabledKey] !== false && <Text style={{ color: !isLight ? '#1E2329' : '#FFF', fontSize: 12, fontWeight: 'bold' }}>✓</Text>}
                                                            </View>
                                                            <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>{opt.label}</Text>
                                                        </TouchableOpacity>

                                                        <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
                                                            {[1, 2, 3].map(w => (
                                                                <TouchableOpacity key={w} onPress={() => setTempStochRsiSettings(prev => ({ ...prev, [opt.widthKey]: w }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                    <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 4, borderWidth: (tempStochRsiSettings[opt.widthKey] || 1) === w ? 1.5 : 0, borderColor: tempStochRsiSettings[opt.colorKey] || opt.defaultColor, backgroundColor: (tempStochRsiSettings[opt.widthKey] || 1) === w ? `${tempStochRsiSettings[opt.colorKey] || opt.defaultColor}20` : 'transparent' }}>
                                                                        <View style={{ width: 12, height: w === 1 ? 1 : w === 2 ? 2 : 3, backgroundColor: (tempStochRsiSettings[opt.widthKey] || 1) === w ? (tempStochRsiSettings[opt.colorKey] || opt.defaultColor) : '#848E9C', borderRadius: 1 }} />
                                                                    </View>
                                                                </TouchableOpacity>
                                                            ))}
                                                        </View>
                                                        <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                            {['#FCD535', '#C056B9', '#0ECB81', '#00C7D8'].map(c => (
                                                                <TouchableOpacity key={c} onPress={() => setTempStochRsiSettings(prev => ({ ...prev, [opt.colorKey]: c }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                    <View style={{ width: 14, height: 14, backgroundColor: c, borderRadius: 2, borderWidth: (tempStochRsiSettings[opt.colorKey] || opt.defaultColor) === c ? 2 : 0, borderColor: !isLight ? '#FFF' : '#000', margin: 2 }} />
                                                                </TouchableOpacity>
                                                            ))}
                                                        </View>
                                                    </View>
                                                ))}
                                            </View>
                                        )}
                                        {selectedSubIndicator === 'ATR' && (
                                            <View style={{ padding: 16 }}>
                                                <View style={{ flexDirection: 'row', paddingHorizontal: 0, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12 }}>Index</Text>
                                                    <Text style={{ flex: 1, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Value</Text>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Width</Text>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Color</Text>
                                                </View>

                                                <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 0, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                    <View style={{ width: 90, flexDirection: 'row', alignItems: 'center' }}>
                                                        <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>ATR</Text>
                                                    </View>

                                                    <View style={{ flex: 1, alignItems: 'center' }}>
                                                        <TextInput
                                                            returnKeyType='done'
                                                            style={{ backgroundColor: !isLight ? ColorPath.bluedark : ColorPath.lightgray4, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 4, minWidth: 60, textAlign: 'center', color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}
                                                            keyboardType="numeric"
                                                            value={String(tempAtrSettings.period || 14)}
                                                            onChangeText={v => { if (v === '') setTempAtrSettings(prev => ({ ...prev, period: '' })); else { const n = parseInt(v); if (!isNaN(n)) setTempAtrSettings(prev => ({ ...prev, period: n })); } }}
                                                        />
                                                    </View>

                                                    <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
                                                        {[1, 2, 3].map(w => (
                                                            <TouchableOpacity key={`atrWidth-${w}`} onPress={() => setTempAtrSettings(prev => ({ ...prev, width: w }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 4, borderWidth: (tempAtrSettings.width || 1) === w ? 1.5 : 0, borderColor: tempAtrSettings.color || '#FCD535', backgroundColor: (tempAtrSettings.width || 1) === w ? `${tempAtrSettings.color || '#FCD535'}20` : 'transparent' }}>
                                                                    <View style={{ width: 12, height: w === 1 ? 1 : w === 2 ? 2 : 3, backgroundColor: (tempAtrSettings.width || 1) === w ? (tempAtrSettings.color || '#FCD535') : '#848E9C', borderRadius: 1 }} />
                                                                </View>
                                                            </TouchableOpacity>
                                                        ))}
                                                    </View>
                                                    <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                        {['#FCD535', '#C056B9', '#0ECB81', '#00C7D8'].map(c => (
                                                            <TouchableOpacity key={`atrColor-${c}`} onPress={() => setTempAtrSettings(prev => ({ ...prev, color: c }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                <View style={{ width: 14, height: 14, backgroundColor: c, borderRadius: 2, borderWidth: (tempAtrSettings.color || '#FCD535') === c ? 2 : 0, borderColor: !isLight ? '#FFF' : '#000', margin: 2 }} />
                                                            </TouchableOpacity>
                                                        ))}
                                                    </View>
                                                </View>
                                            </View>
                                        )}
                                        {selectedSubIndicator === 'KDJ' && (
                                            <View style={{ padding: 16 }}>
                                                <View style={{ flexDirection: 'row', paddingHorizontal: 0, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12 }}>Index</Text>
                                                    <Text style={{ flex: 1, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Value</Text>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Width</Text>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Color</Text>
                                                </View>

                                                {[
                                                    { label: 'K', key: 'n', widthKey: 'kWidth', colorKey: 'kColor', defaultColor: '#FCD535' },
                                                    { label: 'D', key: 'm1', widthKey: 'dWidth', colorKey: 'dColor', defaultColor: '#00C7D8' },
                                                    { label: 'J', key: 'm2', widthKey: 'jWidth', colorKey: 'jColor', defaultColor: '#C056B9' }
                                                ].map((opt, i) => (
                                                    <View key={opt.label} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 0, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                        <Text style={{ width: 90, color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>{opt.label}</Text>

                                                        <View style={{ flex: 1, alignItems: 'center' }}>
                                                            <TextInput
                                                                returnKeyType='done'
                                                                style={{ backgroundColor: !isLight ? ColorPath.bluedark : ColorPath.lightgray4, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 4, minWidth: 60, textAlign: 'center', color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}
                                                                keyboardType="numeric"
                                                                value={String(tempKdjSettings[opt.key] || 1)}
                                                                onChangeText={v => { if (v === '') setTempKdjSettings(prev => ({ ...prev, [opt.key]: '' })); else { const n = parseInt(v); if (!isNaN(n)) setTempKdjSettings(prev => ({ ...prev, [opt.key]: n })); } }}
                                                            />
                                                        </View>

                                                        <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
                                                            {[1, 2, 3].map(w => (
                                                                <TouchableOpacity key={w} onPress={() => setTempKdjSettings(prev => ({ ...prev, [opt.widthKey]: w }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                    <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 4, borderWidth: (tempKdjSettings[opt.widthKey] || 1) === w ? 1.5 : 0, borderColor: tempKdjSettings[opt.colorKey] || opt.defaultColor, backgroundColor: (tempKdjSettings[opt.widthKey] || 1) === w ? `${tempKdjSettings[opt.colorKey] || opt.defaultColor}20` : 'transparent' }}>
                                                                        <View style={{ width: 12, height: w === 1 ? 1 : w === 2 ? 2 : 3, backgroundColor: (tempKdjSettings[opt.widthKey] || 1) === w ? (tempKdjSettings[opt.colorKey] || opt.defaultColor) : '#848E9C', borderRadius: 1 }} />
                                                                    </View>
                                                                </TouchableOpacity>
                                                            ))}
                                                        </View>

                                                        <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                            {['#FCD535', '#C056B9', '#0ECB81', '#00C7D8'].map(c => (
                                                                <TouchableOpacity key={c} onPress={() => setTempKdjSettings(prev => ({ ...prev, [opt.colorKey]: c }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                    <View style={{ width: 14, height: 14, backgroundColor: c, borderRadius: 2, borderWidth: (tempKdjSettings[opt.colorKey] || opt.defaultColor) === c ? 2 : 0, borderColor: !isLight ? '#FFF' : '#000', margin: 2 }} />
                                                                </TouchableOpacity>
                                                            ))}
                                                        </View>
                                                    </View>
                                                ))}
                                            </View>
                                        )}
                                        {selectedSubIndicator === 'SAR' && (
                                            <View style={{ padding: 16 }}>
                                                {[{ label: 'Step', key: 'step' }, { label: 'Max', key: 'max' }].map(f => (
                                                    <View key={f.key} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                        <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 15 }}>{f.label}</Text>
                                                        <TextInput
                                                            returnKeyType='done'
                                                            style={{ backgroundColor: !isLight ? ColorPath.bluedark : ColorPath.lightgray4, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 6, minWidth: 70, textAlign: 'center', color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 15 }}
                                                            keyboardType="numeric"
                                                            value={String(tempSarSettings[f.key])}
                                                            onChangeText={v => { if (v === '') setTempSarSettings(prev => ({ ...prev, [f.key]: '' })); else { const n = parseFloat(v); if (!isNaN(n)) setTempSarSettings(prev => ({ ...prev, [f.key]: n })); } }}
                                                        />
                                                    </View>
                                                ))}

                                                <View style={{ flexDirection: 'row', paddingHorizontal: 0, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12 }}>Line</Text>
                                                    <Text style={{ flex: 1, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Width</Text>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Color</Text>
                                                </View>

                                                {[
                                                    { label: 'Bull', colorKey: 'bullColor', defaultColor: '#0ECB81' },
                                                    { label: 'Bear', colorKey: 'bearColor', defaultColor: '#F6465D' }
                                                ].map((opt, i) => (
                                                    <View key={opt.label} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 0, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                        <Text style={{ width: 90, color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>{opt.label}</Text>

                                                        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
                                                            {[1, 2, 3].map(w => (
                                                                <TouchableOpacity key={w} onPress={() => setTempSarSettings(prev => ({ ...prev, width: w }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                    <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 4, borderWidth: (tempSarSettings.width || 1) === w ? 1.5 : 0, borderColor: tempSarSettings[opt.colorKey] || opt.defaultColor, backgroundColor: (tempSarSettings.width || 1) === w ? `${tempSarSettings[opt.colorKey] || opt.defaultColor}20` : 'transparent' }}>
                                                                        <View style={{ width: 12, height: w === 1 ? 1 : w === 2 ? 2 : 3, backgroundColor: (tempSarSettings.width || 1) === w ? (tempSarSettings[opt.colorKey] || opt.defaultColor) : '#848E9C', borderRadius: 1 }} />
                                                                    </View>
                                                                </TouchableOpacity>
                                                            ))}
                                                        </View>

                                                        <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                            {['#0ECB81', '#F6465D', '#FCD535', '#00C7D8'].map(c => (
                                                                <TouchableOpacity key={c} onPress={() => setTempSarSettings(prev => ({ ...prev, [opt.colorKey]: c }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                    <View style={{ width: 14, height: 14, backgroundColor: c, borderRadius: 2, borderWidth: (tempSarSettings[opt.colorKey] || opt.defaultColor) === c ? 2 : 0, borderColor: !isLight ? '#FFF' : '#000', margin: 2 }} />
                                                                </TouchableOpacity>
                                                            ))}
                                                        </View>
                                                    </View>
                                                ))}
                                            </View>
                                        )}
                                        {selectedSubIndicator === 'VOL' && (
                                            <View style={{ padding: 16 }}>
                                                <Text style={{ color: '#848E9C', fontSize: 12, lineHeight: 18, marginBottom: 16 }}>
                                                    MAVOL means that the volume of a certain period is added up and averaged to form a smoother curve in the histogram of the volume, i.e. the average volume line.
                                                </Text>

                                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16, zIndex: 10 }}>
                                                    <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 14, marginTop: 8 }}>Long</Text>
                                                    <View style={{ zIndex: 10 }}>
                                                        <TouchableOpacity onPress={() => setVolDropdown(volDropdown === 'long' ? null : 'long')} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: !isLight ? ColorPath.bluedark : ColorPath.lightgray4, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 6, minWidth: 100, justifyContent: 'space-between' }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                            <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>{tempVolSettings.longStyle || 'Solid'}</Text>
                                                            <Text style={{ color: '#848E9C', fontSize: 10, marginLeft: 8 }}>▼</Text>
                                                        </TouchableOpacity>
                                                        {volDropdown === 'long' && (
                                                            <View style={{ position: 'absolute', top: 40, right: 0, backgroundColor: !isLight ? '#3B4046' : '#FFFFFF', borderRadius: 6, width: 140, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 5, elevation: 10, paddingVertical: 6, zIndex: 999 }}>
                                                                <TouchableOpacity style={{ paddingVertical: 12, paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'space-between' }} onPress={() => { setTempVolSettings(p => ({ ...p, longStyle: 'Solid' })); setVolDropdown(null); }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                    <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 14 }}>Solid</Text>
                                                                    {tempVolSettings.longStyle === 'Solid' && <Text style={{ color: ColorPath.lightgreen, fontSize: 14, fontWeight: 'bold' }}>✓</Text>}
                                                                </TouchableOpacity>
                                                                <TouchableOpacity style={{ paddingVertical: 12, paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'space-between' }} onPress={() => { setTempVolSettings(p => ({ ...p, longStyle: 'Hollow' })); setVolDropdown(null); }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                    <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 14 }}>Hollow</Text>
                                                                    {tempVolSettings.longStyle === 'Hollow' && <Text style={{ color: ColorPath.lightgreen, fontSize: 14, fontWeight: 'bold' }}>✓</Text>}
                                                                </TouchableOpacity>
                                                            </View>
                                                        )}
                                                    </View>
                                                </View>
                                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24, zIndex: 9 }}>
                                                    <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 14, marginTop: 8 }}>Short</Text>
                                                    <View style={{ zIndex: 9 }}>
                                                        <TouchableOpacity onPress={() => setVolDropdown(volDropdown === 'short' ? null : 'short')} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: !isLight ? ColorPath.bluedark : ColorPath.lightgray4, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 6, minWidth: 100, justifyContent: 'space-between' }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                            <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>{tempVolSettings.shortStyle || 'Solid'}</Text>
                                                            <Text style={{ color: '#848E9C', fontSize: 10, marginLeft: 8 }}>▼</Text>
                                                        </TouchableOpacity>
                                                        {volDropdown === 'short' && (
                                                            <View style={{ position: 'absolute', top: 40, right: 0, backgroundColor: !isLight ? '#3B4046' : '#FFFFFF', borderRadius: 6, width: 140, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 5, elevation: 10, paddingVertical: 6, zIndex: 999 }}>
                                                                <TouchableOpacity style={{ paddingVertical: 12, paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'space-between' }} onPress={() => { setTempVolSettings(p => ({ ...p, shortStyle: 'Solid' })); setVolDropdown(null); }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                    <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 14 }}>Solid</Text>
                                                                    {tempVolSettings.shortStyle === 'Solid' && <Text style={{ color: ColorPath.lightgreen, fontSize: 14, fontWeight: 'bold' }}>✓</Text>}
                                                                </TouchableOpacity>
                                                                <TouchableOpacity style={{ paddingVertical: 12, paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'space-between' }} onPress={() => { setTempVolSettings(p => ({ ...p, shortStyle: 'Hollow' })); setVolDropdown(null); }} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                    <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 14 }}>Hollow</Text>
                                                                    {tempVolSettings.shortStyle === 'Hollow' && <Text style={{ color: ColorPath.lightgreen, fontSize: 14, fontWeight: 'bold' }}>✓</Text>}
                                                                </TouchableOpacity>
                                                            </View>
                                                        )}
                                                    </View>
                                                </View>

                                                <View style={{ flexDirection: 'row', paddingHorizontal: 0, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12 }}>Index</Text>
                                                    <Text style={{ width: 60, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Value</Text>
                                                    <Text style={{ flex: 1, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Width</Text>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Color</Text>
                                                </View>

                                                {/* MAVOL1 */}
                                                <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 0, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                    <TouchableOpacity style={{ width: 90, flexDirection: 'row', alignItems: 'center' }} onPress={() => setTempVolSettings(prev => ({ ...prev, ma1Enabled: prev.ma1Enabled === false ? true : false }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                        <View style={{ width: 20, height: 20, borderRadius: 4, borderWidth: 1, borderColor: tempVolSettings.ma1Enabled !== false ? 'transparent' : '#848E9C', backgroundColor: tempVolSettings.ma1Enabled !== false ? !isLight ? '#EAECEF' : '#1E2329' : 'transparent', alignItems: 'center', justifyContent: 'center', marginRight: 8 }}>
                                                            {tempVolSettings.ma1Enabled !== false && <Text style={{ color: !isLight ? '#1E2329' : '#FFF', fontSize: 12, fontWeight: 'bold' }}>✓</Text>}
                                                        </View>
                                                        <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>MAVOL1</Text>
                                                    </TouchableOpacity>

                                                    <View style={{ width: 60 }}>
                                                        <TextInput
                                                            returnKeyType='done'
                                                            style={{ backgroundColor: !isLight ? ColorPath.bluedark : ColorPath.lightgray4, borderRadius: 4, paddingHorizontal: 4, paddingVertical: 4, textAlign: 'center', color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}
                                                            keyboardType="numeric"
                                                            value={String(tempVolSettings.ma1Period)}
                                                            onChangeText={v => { if (v === '') setTempVolSettings(prev => ({ ...prev, ma1Period: '' })); else { const n = parseInt(v); if (!isNaN(n)) setTempVolSettings(prev => ({ ...prev, ma1Period: n })); } }}
                                                        />
                                                    </View>

                                                    <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
                                                        {[1, 2, 3].map(w => (
                                                            <TouchableOpacity key={w} onPress={() => setTempVolSettings(prev => ({ ...prev, ma1Width: w }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 4, borderWidth: (tempVolSettings.ma1Width || 1) === w ? 1.5 : 0, borderColor: tempVolSettings.ma1Color || '#FCD535', backgroundColor: (tempVolSettings.ma1Width || 1) === w ? `${tempVolSettings.ma1Color || '#FCD535'}20` : 'transparent' }}>
                                                                    <View style={{ width: 12, height: w === 1 ? 1 : w === 2 ? 2 : 3, backgroundColor: (tempVolSettings.ma1Width || 1) === w ? (tempVolSettings.ma1Color || '#FCD535') : '#848E9C', borderRadius: 1 }} />
                                                                </View>
                                                            </TouchableOpacity>
                                                        ))}
                                                    </View>

                                                    <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                        {['#FCD535', '#C056B9', '#0ECB81', '#00C7D8'].map(c => (
                                                            <TouchableOpacity key={c} onPress={() => setTempVolSettings(prev => ({ ...prev, ma1Color: c }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                <View style={{ width: 14, height: 14, backgroundColor: c, borderRadius: 2, borderWidth: (tempVolSettings.ma1Color || '#FCD535') === c ? 2 : 0, borderColor: !isLight ? '#FFF' : '#000', margin: 2 }} />
                                                            </TouchableOpacity>
                                                        ))}
                                                    </View>
                                                </View>

                                                {/* MAVOL2 */}
                                                <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 0, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                    <TouchableOpacity style={{ width: 90, flexDirection: 'row', alignItems: 'center' }} onPress={() => setTempVolSettings(prev => ({ ...prev, ma2Enabled: prev.ma2Enabled === false ? true : false }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                        <View style={{ width: 20, height: 20, borderRadius: 4, borderWidth: 1, borderColor: tempVolSettings.ma2Enabled !== false ? 'transparent' : '#848E9C', backgroundColor: tempVolSettings.ma2Enabled !== false ? !isLight ? '#EAECEF' : '#1E2329' : 'transparent', alignItems: 'center', justifyContent: 'center', marginRight: 8 }}>
                                                            {tempVolSettings.ma2Enabled !== false && <Text style={{ color: !isLight ? '#1E2329' : '#FFF', fontSize: 12, fontWeight: 'bold' }}>✓</Text>}
                                                        </View>
                                                        <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>MAVOL2</Text>
                                                    </TouchableOpacity>

                                                    <View style={{ width: 60 }}>
                                                        <TextInput
                                                            returnKeyType='done'
                                                            style={{ backgroundColor: !isLight ? ColorPath.bluedark : ColorPath.lightgray4, borderRadius: 4, paddingHorizontal: 4, paddingVertical: 4, textAlign: 'center', color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}
                                                            keyboardType="numeric"
                                                            value={String(tempVolSettings.ma2Period)}
                                                            onChangeText={v => { if (v === '') setTempVolSettings(prev => ({ ...prev, ma2Period: '' })); else { const n = parseInt(v); if (!isNaN(n)) setTempVolSettings(prev => ({ ...prev, ma2Period: n })); } }}
                                                        />
                                                    </View>

                                                    <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
                                                        {[1, 2, 3].map(w => (
                                                            <TouchableOpacity key={w} onPress={() => setTempVolSettings(prev => ({ ...prev, ma2Width: w }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 4, borderWidth: (tempVolSettings.ma2Width || 1) === w ? 1.5 : 0, borderColor: tempVolSettings.ma2Color || '#C056B9', backgroundColor: (tempVolSettings.ma2Width || 1) === w ? `${tempVolSettings.ma2Color || '#C056B9'}20` : 'transparent' }}>
                                                                    <View style={{ width: 12, height: w === 1 ? 1 : w === 2 ? 2 : 3, backgroundColor: (tempVolSettings.ma2Width || 1) === w ? (tempVolSettings.ma2Color || '#C056B9') : '#848E9C', borderRadius: 1 }} />
                                                                </View>
                                                            </TouchableOpacity>
                                                        ))}
                                                    </View>

                                                    <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                        {['#FCD535', '#C056B9', '#0ECB81', '#00C7D8'].map(c => (
                                                            <TouchableOpacity key={c} onPress={() => setTempVolSettings(prev => ({ ...prev, ma2Color: c }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                <View style={{ width: 14, height: 14, backgroundColor: c, borderRadius: 2, borderWidth: (tempVolSettings.ma2Color || '#C056B9') === c ? 2 : 0, borderColor: !isLight ? '#FFF' : '#000', margin: 2 }} />
                                                            </TouchableOpacity>
                                                        ))}
                                                    </View>
                                                </View>
                                            </View>
                                        )}
                                        {selectedSubIndicator === 'AVL' && (
                                            <View style={{ padding: 16 }}>
                                                <View style={{ flexDirection: 'row', paddingHorizontal: 0, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                    <Text style={{ flex: 1, color: '#848E9C', fontSize: 12 }}>Index</Text>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Width</Text>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Color</Text>
                                                </View>

                                                <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 0, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
                                                        <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>AVL</Text>
                                                    </View>

                                                    <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
                                                        {[1, 2, 3].map(w => (
                                                            <TouchableOpacity key={`avlWidth-${w}`} onPress={() => setTempAvlSettings(prev => ({ ...prev, width: w }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 4, borderWidth: (tempAvlSettings.width || 1) === w ? 1.5 : 0, borderColor: tempAvlSettings.color || '#FF9800', backgroundColor: (tempAvlSettings.width || 1) === w ? `${tempAvlSettings.color || '#FF9800'}20` : 'transparent' }}>
                                                                    <View style={{ width: 12, height: w === 1 ? 1 : w === 2 ? 2 : 3, backgroundColor: (tempAvlSettings.width || 1) === w ? (tempAvlSettings.color || '#FF9800') : '#848E9C', borderRadius: 1 }} />
                                                                </View>
                                                            </TouchableOpacity>
                                                        ))}
                                                    </View>
                                                    <View style={{ width: 90, flexDirection: 'row', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                        {['#FCD535', '#C056B9', '#0ECB81', '#00C7D8'].map(c => (
                                                            <TouchableOpacity key={`avlColor-${c}`} onPress={() => setTempAvlSettings(prev => ({ ...prev, color: c }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                <View style={{ width: 14, height: 14, backgroundColor: c, borderRadius: 2, borderWidth: (tempAvlSettings.color || '#FF9800') === c ? 2 : 0, borderColor: !isLight ? '#FFF' : '#000', margin: 2 }} />
                                                            </TouchableOpacity>
                                                        ))}
                                                    </View>
                                                </View>
                                            </View>
                                        )}
                                        {selectedSubIndicator === 'SUPER' && (
                                            <View style={{ padding: 16 }}>
                                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                    <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 14 }}>ATR Length</Text>
                                                    <TextInput
                                                        returnKeyType='done'
                                                        style={{ backgroundColor: !isLight ? ColorPath.bluedark : ColorPath.lightgray4, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 6, minWidth: 70, textAlign: 'center', color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 14 }}
                                                        keyboardType="numeric"
                                                        value={String(tempSuperSettings.atrLength)}
                                                        onChangeText={v => { if (v === '') setTempSuperSettings(prev => ({ ...prev, atrLength: '' })); else { const n = parseInt(v); if (!isNaN(n)) setTempSuperSettings(prev => ({ ...prev, atrLength: n })); } }}
                                                    />
                                                </View>
                                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                    <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 14 }}>Factor</Text>
                                                    <TextInput
                                                        returnKeyType='done'
                                                        style={{ backgroundColor: !isLight ? ColorPath.bluedark : ColorPath.lightgray4, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 6, minWidth: 70, textAlign: 'center', color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 14 }}
                                                        keyboardType="numeric"
                                                        value={String(tempSuperSettings.factor)}
                                                        onChangeText={v => { if (v === '') setTempSuperSettings(prev => ({ ...prev, factor: '' })); else { const n = parseFloat(v); if (!isNaN(n)) setTempSuperSettings(prev => ({ ...prev, factor: n })); } }}
                                                    />
                                                </View>

                                                <View style={{ flexDirection: 'row', paddingHorizontal: 0, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                    <Text style={{ width: 90, color: '#848E9C', fontSize: 12 }}>Line</Text>
                                                    <Text style={{ flex: 1, color: '#848E9C', fontSize: 12, textAlign: 'center' }}>Width</Text>
                                                </View>

                                                {[
                                                    { label: 'Up Trend', colorKey: 'upColor', defaultColor: '#0ECB81', widthKey: 'upWidth' },
                                                    { label: 'Down Trend', colorKey: 'downColor', defaultColor: '#F6465D', widthKey: 'downWidth' }
                                                ].map((opt, i) => (
                                                    <View key={opt.label} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 0, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF' }}>
                                                        <Text style={{ width: 90, color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 13 }}>{opt.label}</Text>

                                                        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
                                                            {[1, 2, 3].map(w => (
                                                                <TouchableOpacity key={w} onPress={() => setTempSuperSettings(prev => ({ ...prev, [opt.widthKey]: w }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                                    <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 4, borderWidth: (tempSuperSettings[opt.widthKey] || 2) === w ? 1.5 : 0, borderColor: tempSuperSettings[opt.colorKey] || opt.defaultColor, backgroundColor: (tempSuperSettings[opt.widthKey] || 2) === w ? `${tempSuperSettings[opt.colorKey] || opt.defaultColor}20` : 'transparent' }}>
                                                                        <View style={{ width: 12, height: w === 1 ? 1 : w === 2 ? 2 : 3, backgroundColor: (tempSuperSettings[opt.widthKey] || 2) === w ? (tempSuperSettings[opt.colorKey] || opt.defaultColor) : '#848E9C', borderRadius: 1 }} />
                                                                    </View>
                                                                </TouchableOpacity>
                                                            ))}
                                                        </View>
                                                    </View>
                                                ))}

                                                <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 0, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: !isLight ? '#2B3139' : '#EAECEF', gap: 16 }}>
                                                    <TouchableOpacity style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }} onPress={() => setTempSuperSettings(prev => ({ ...prev, upEnabled: !prev.upEnabled }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                        <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: tempSuperSettings.upEnabled ? 'transparent' : '#848E9C', backgroundColor: tempSuperSettings.upEnabled ? ColorPath.lightgreen : 'transparent', alignItems: 'center', justifyContent: 'center', marginRight: 8 }}>
                                                            {tempSuperSettings.upEnabled && <Text style={{ color: '#000', fontSize: 10, fontWeight: 'bold' }}>✓</Text>}
                                                        </View>
                                                        <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 12 }}>Up Trend Background</Text>
                                                    </TouchableOpacity>
                                                    <TouchableOpacity style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }} onPress={() => setTempSuperSettings(prev => ({ ...prev, downEnabled: !prev.downEnabled }))} hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                                        <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: tempSuperSettings.downEnabled ? 'transparent' : '#848E9C', backgroundColor: tempSuperSettings.downEnabled ? ColorPath.lightgreen : 'transparent', alignItems: 'center', justifyContent: 'center', marginRight: 8 }}>
                                                            {tempSuperSettings.downEnabled && <Text style={{ color: '#000', fontSize: 10, fontWeight: 'bold' }}>✓</Text>}
                                                        </View>
                                                        <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontSize: 12 }}>Down Trend Background</Text>
                                                    </TouchableOpacity>
                                                </View>
                                            </View>
                                        )}

                                    </ScrollView>
                                </KeyboardAvoidingView>
                                <View style={{ flexDirection: 'row', paddingHorizontal: 16, paddingTop: 12, paddingBottom: Platform.OS === 'ios' ? 34 : 24, backgroundColor: !isLight ? '#000000' : '#FFFFFF' }}>
                                    <TouchableOpacity style={{ flex: 1, backgroundColor: !isLight ? ColorPath.bluedark : ColorPath.lightgray4, padding: 14, borderRadius: 6, alignItems: 'center', marginRight: 8 }} onPress={() => {
                                        const DC = ['#FCD535', '#C056B9', '#0ECB81', '#3375FF', '#FF6838', '#00C7D8', '#8B5CF6', '#F97316', '#10B981', '#EF4444'];
                                        if (selectedSubIndicator === 'MA') setTempMaSettings([...Array(10)].map((_, i) => ({ enabled: i < 3, period: [7, 25, 99, 5, 10, 20, 50, 100, 200, 30][i], width: 1, color: DC[i] })));
                                        else if (selectedSubIndicator === 'EMA') setTempEmaSettings([...Array(10)].map((_, i) => ({ enabled: i < 3, period: [7, 20, 99, 5, 10, 30, 50, 100, 200, 14][i], width: 1, color: DC[i] })));
                                        else if (selectedSubIndicator === 'BOLL') setTempBollSettings({ period: 20, multiplier: 2, width: 1, upperColor: '#FCD535', midColor: '#C056B9', lowerColor: '#8A2BE2' });
                                        else if (selectedSubIndicator === 'MACD') setTempMacdSettings({ fast: 12, slow: 26, signal: 9, difEnabled: true, difWidth: 1, difColor: '#FCD535', deaEnabled: true, deaWidth: 1, deaColor: '#C056B9', macdEnabled: true, longGrowStyle: 'Hollow', longGrowColor: '#0ECB81', longFallStyle: 'Solid', longFallColor: '#0ECB81', shortGrowStyle: 'Hollow', shortGrowColor: '#F6465D', shortFallStyle: 'Solid', shortFallColor: '#F6465D' });
                                        else if (selectedSubIndicator === 'RSI') setTempRsiSettings({ rsi1Enabled: true, period1: 6, width1: 1, color1: '#FCD535', rsi2Enabled: true, period2: 14, width2: 1, color2: '#C056B9', rsi3Enabled: true, period3: 24, width3: 1, color3: '#0ECB81', upperEnabled: true, upperValue: 70, upperWidth: 1, upperColor: '#848E9C', lowerEnabled: true, lowerValue: 30, lowerWidth: 1, lowerColor: '#848E9C' });
                                        else if (selectedSubIndicator === 'KDJ') setTempKdjSettings({ n: 9, m1: 3, m2: 3 });
                                        else if (selectedSubIndicator === 'SAR') setTempSarSettings(DEFAULT_SAR_SETTINGS);
                                        else if (selectedSubIndicator === 'AVL') setTempAvlSettings({ width: 1, color: '#FF9800' });
                                        else if (selectedSubIndicator === 'VOL') setTempVolSettings({ longStyle: 'Solid', shortStyle: 'Solid', ma1Enabled: true, ma1Period: 5, ma1Width: 1, ma2Enabled: true, ma2Period: 10, ma2Width: 1 });
                                        else if (selectedSubIndicator === 'SUPER') setTempSuperSettings({ period: 10, multiplier: 3, upEnabled: true, upWidth: 2, downEnabled: true, downWidth: 2 });
                                        else if (selectedSubIndicator === 'OBV') setTempObvSettings({ obvWidth: 1, obvColor: '#FCD535', maEnabled: false, maPeriod: 7, maWidth: 1, maColor: '#C056B9', emaEnabled: false, emaPeriod: 7, emaWidth: 1, emaColor: '#00C7D8' });
                                        else if (selectedSubIndicator === 'WR') setTempWrSettings({ period: 14, width: 1, color: '#FCD535' });
                                        else if (selectedSubIndicator === 'StochRSI') setTempStochRsiSettings({ lengthRSI: 14, lengthStoch: 14, smoothK: 3, smoothD: 3, kEnabled: true, kWidth: 1, kColor: '#FCD535', dEnabled: true, dWidth: 1, dColor: '#C056B9' });
                                        else if (selectedSubIndicator === 'ATR') setTempAtrSettings({ period: 14, width: 1, color: '#FCD535' });
                                    }}
                                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                        <Text style={{ color: !isLight ? '#EAECEF' : '#1E2329', fontWeight: 'bold', fontSize: 15 }}>Reset</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity style={{ flex: 1, backgroundColor: ColorPath.lightgreen, padding: 14, borderRadius: 6, alignItems: 'center', marginLeft: 8 }} onPress={() => {
                                        if (selectedSubIndicator === 'MA') setMaSettings(tempMaSettings);
                                        else if (selectedSubIndicator === 'EMA') setEmaSettings(tempEmaSettings);
                                        else if (selectedSubIndicator === 'BOLL') setBollSettings(tempBollSettings);
                                        else if (selectedSubIndicator === 'MACD') setMacdSettings(tempMacdSettings);
                                        else if (selectedSubIndicator === 'RSI') setRsiSettings(tempRsiSettings);
                                        else if (selectedSubIndicator === 'KDJ') setKdjSettings(tempKdjSettings);
                                        else if (selectedSubIndicator === 'SAR') setSarSettings(tempSarSettings);
                                        else if (selectedSubIndicator === 'AVL') setAvlSettings(tempAvlSettings);
                                        else if (selectedSubIndicator === 'VOL') setVolSettings(tempVolSettings);
                                        else if (selectedSubIndicator === 'SUPER') setSuperSettings(tempSuperSettings);
                                        else if (selectedSubIndicator === 'OBV') setObvSettings(tempObvSettings);
                                        else if (selectedSubIndicator === 'WR') setWrSettings(tempWrSettings);
                                        else if (selectedSubIndicator === 'StochRSI') setStochRsiSettings(tempStochRsiSettings);
                                        else if (selectedSubIndicator === 'ATR') setAtrSettings(tempAtrSettings);
                                        setSubSettingsVisible(false);
                                    }}
                                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                        <Text style={{ color: '#000000', fontWeight: 'bold', fontSize: 15 }}>Confirm</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )}
                    </View>
                </SafeAreaView>
            </Modal>

            {/* Go to Date Modal */}
            <Modal visible={gotoDateModalVisible} transparent animationType="fade">
                <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setGotoDateModalVisible(false)}>
                    <TouchableWithoutFeedback>
                        <View style={[styles.modalContent, { paddingHorizontal: 16, backgroundColor: dynamicBg }]}>
                            <View style={{ alignItems: 'center', marginTop: -10 }}>
                                <View style={{ width: 40, height: 4, backgroundColor: Colors.border, borderRadius: 2 }} />
                            </View>
                            <Text style={{ color: dynamicTextPrimary, fontSize: 18, fontWeight: 'bold', marginVertical: 20 }}>Go to Date</Text>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 }}>
                                <TouchableOpacity
                                    style={{ flex: 1, backgroundColor: !isLight ? Colors.surface : '#F5F5F5', padding: 12, borderRadius: 6, alignItems: 'center', marginRight: 8 }}
                                    onPress={() => { setPickerMode('date'); setShowPicker(true); }}
                                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                    <Text style={{ color: dynamicTextPrimary }}>
                                        {selectedGotoDate.toISOString().split('T')[0]}
                                    </Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={{ flex: 1, backgroundColor: 'transparent', borderColor: dynamicTextPrimary, borderWidth: 1, padding: 12, borderRadius: 6, alignItems: 'center', marginLeft: 8 }}
                                    onPress={() => { setPickerMode('time'); setShowPicker(true); }}
                                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                    <Text style={{ color: dynamicTextPrimary }}>
                                        {selectedGotoDate.toTimeString().split(' ')[0]}
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 20 }}>
                                <TouchableOpacity
                                    style={{ flex: 1, backgroundColor: !isLight ? Colors.surface : '#F5F5F5', padding: 14, borderRadius: 6, alignItems: 'center', marginRight: 8 }}
                                    onPress={() => setSelectedGotoDate(new Date())}
                                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                    <Text style={{ color: dynamicTextPrimary, fontWeight: 'bold' }}>Reset</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={{ flex: 1, backgroundColor: ColorPath.lightgreen, padding: 14, borderRadius: 6, alignItems: 'center', marginLeft: 8 }}
                                    onPress={() => {
                                        setGotoDateModalVisible(false);
                                        if (webviewRef.current) {
                                            webviewRef.current.postMessage(JSON.stringify({
                                                type: 'gotoDate',
                                                time: Math.floor(selectedGotoDate.getTime() / 1000)
                                            }));
                                        }
                                    }}
                                    hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}>
                                    <Text style={{ color: '#000000', fontWeight: 'bold' }}>Confirm</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </TouchableWithoutFeedback>
                </TouchableOpacity>
            </Modal>

            {showPicker && (
                <DateTimePicker
                    value={selectedGotoDate}
                    mode={pickerMode}
                    is24Hour={true}
                    display="default"
                    onChange={(event, selected) => {
                        setShowPicker(false);
                        if (selected) {
                            setSelectedGotoDate(selected);
                        }
                    }}
                />
            )}
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Colors.bg,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 12,
    },
    headerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    headerTitle: {
        color: Colors.textPrimary,
        fontSize: 20,
        fontWeight: 'bold',
    },
    headerSubtitle: {
        color: Colors.textSecondary,
        fontSize: 12,
    },
    headerRight: {
        flexDirection: 'row',
    },
    topTabs: {
        flexDirection: 'row',
        paddingHorizontal: 16,
        paddingBottom: 8,
    },
    topTab: {
        color: Colors.textSecondary,
        fontSize: 14,
        marginRight: 24,
        fontWeight: '600',
    },
    activeTopTab: {
        color: Colors.textPrimary,
        borderBottomWidth: 2,
        borderBottomColor: ColorPath.lightgreen,
        paddingBottom: 4,
    },
    priceBanner: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 12,
    },
    priceLeft: {
        justifyContent: 'center',
    },
    largePrice: {
        fontSize: 32,
        fontWeight: 'bold',
        marginBottom: 4,
    },
    fiatPrice: {
        color: Colors.textPrimary,
        fontSize: 14,
        marginRight: 8,
    },
    changePercent: {
        fontSize: 14,
        fontWeight: 'bold',
    },
    priceRightGrid: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    statColumn: {
        marginLeft: 16,
    },
    statRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 4,
    },
    statLabel: {
        color: Colors.textSecondary,
        fontSize: 10,
        marginRight: 8,
    },
    statValue: {
        color: Colors.textPrimary,
        fontSize: 10,
        fontWeight: '500',
    },
    intervalTabs: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderColor: Colors.border,
    },
    verticalDivider: {
        width: 1,
        height: 16,
        backgroundColor: Colors.border,
        marginHorizontal: 8,
    },
    toolBtn: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        justifyContent: 'center',
        alignItems: 'center',
    },
    intervalContainer: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        marginRight: 2,
    },
    activeIntervalContainer: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        marginRight: 8,
        borderRadius: 4,
        backgroundColor: Colors.surface,
    },
    intervalText: {
        color: Colors.textSecondary,
        fontSize: 13,
        fontWeight: '500',
    },
    activeIntervalText: {
        color: ColorPath.lightgreen,
        fontWeight: 'bold',
    },
    chartContainer: {
        flex: 1,
        position: 'relative',
    },
    webview: {
        flex: 1,
        backgroundColor: 'transparent',
    },
    loaderOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'transparent',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 10,
    },
    bottomBar: {
        flexDirection: 'row',
        padding: 12,
        paddingBottom: 24, // Safe area padding manually added for style
        borderTopWidth: 1,
        borderTopColor: Colors.border,
        backgroundColor: Colors.bg,
    },
    bottomIcons: {
        flexDirection: 'row',
        flex: 0.8,
        justifyContent: 'space-around',
        alignItems: 'center',
    },
    bottomIconWrap: {
        alignItems: 'center',
    },
    bottomIconText: {
        color: Colors.textSecondary,
        fontSize: 10,
        marginTop: 4,
    },
    tradeButtons: {
        flex: 1.5,
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingLeft: 12,
    },
    tradeBtn: {
        flex: 1,
        height: 44,
        borderRadius: 6,
        justifyContent: 'center',
        alignItems: 'center',
        marginHorizontal: 4,
    },
    tradeBtnText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: 'bold',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        backgroundColor: Colors.bg,
        borderTopLeftRadius: 16,
        borderTopRightRadius: 16,
        maxHeight: '70%',
        paddingBottom: 20,
    },
    modalCategoryTitle: {
        color: Colors.textSecondary,
        fontSize: 12,
        paddingHorizontal: 16,
        paddingTop: 16,
        paddingBottom: 8,
    },
    modalItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 14,
    },
    activeModalItem: {
        backgroundColor: '#FFFFFF',
    },
    activeModalItemText: {
        color: '#000000',
        fontWeight: 'bold',
    },
    modalItemText: {
        color: Colors.textPrimary,
        fontSize: 16,
    },
    indicatorModalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 16,
    },
    indicatorModalTitle: {
        fontSize: 20,
        fontWeight: 'bold',
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderBottomWidth: 1,
    },
    searchInput: {
        flex: 1,
        fontSize: 16,
        padding: 0,
    },
    listSubHeader: {
        color: '#848E9C',
        fontSize: 12,
        fontWeight: '600',
        paddingHorizontal: 16,
        paddingVertical: 12,
        letterSpacing: 1,
    },
    indicatorItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 14,
        paddingHorizontal: 16,
    },
    backIcon: {
        width: wp(6.5),
        height: hp(2.5),
        resizeMode: "contain",
    }
});

export default BinanceChart;