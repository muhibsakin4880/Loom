import React, { ComponentRef, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { EdgeInsets } from 'react-native-safe-area-context';
import { LoomUser, PendingAuthAction } from '../../types/loom';
import { DEFAULT_SIGNED_IN_USER } from '../../data/mockFeed';
import { COLORS, FONTS } from '../../theme/tokens';
import { LoomMark } from '../brand/LoomMark';
import {
  ArrowLeftIcon,
  CloseIcon,
  GoogleGIcon,
  PhoneIcon,
} from '../icons/LoomIcons';
import { triggerLightHaptic, triggerMediumHaptic } from '../../utils/haptics';

interface AuthBottomSheetProps {
  pendingAction: PendingAuthAction | null;
  insets: EdgeInsets;
  onDismiss: () => void;
  onAuthenticated: (user: LoomUser, action: PendingAuthAction) => void;
}

type AuthStep = 'options' | 'phone' | 'otp';

export const AuthBottomSheet: React.FC<AuthBottomSheetProps> = ({
  pendingAction,
  insets,
  onDismiss,
  onAuthenticated,
}) => {
  const [step, setStep] = useState<AuthStep>('options');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [isLoading, setIsLoading] = useState<'google' | 'send' | 'verify' | null>(
    null,
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const otpInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const authTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const translateY = useSharedValue(480);
  const backdropOpacity = useSharedValue(0);
  const googleScale = useSharedValue(1);
  const phoneBtnScale = useSharedValue(1);

  const visible = pendingAction !== null;

  useEffect(() => {
    if (visible) {
      setStep('options');
      setPhoneInput('');
      setOtpInput('');
      setIsLoading(null);
      setErrorMsg(null);
      backdropOpacity.value = withTiming(1, { duration: 220 });
      translateY.value = withSpring(0, {
        damping: 22,
        stiffness: 250,
        mass: 0.82,
      });
    } else {
      backdropOpacity.value = withTiming(0, { duration: 160 });
      translateY.value = withTiming(480, {
        duration: 180,
        easing: Easing.in(Easing.quad),
      });
    }
  }, [backdropOpacity, translateY, visible]);

  useEffect(() => {
    return () => {
      if (authTimerRef.current) clearTimeout(authTimerRef.current);
    };
  }, []);

  // Android hardware back button dismissal
  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step === 'otp') {
        setStep('phone');
        setErrorMsg(null);
        return true;
      }
      if (step === 'phone') {
        setStep('options');
        setErrorMsg(null);
        return true;
      }
      onDismiss();
      return true;
    });
    return () => sub.remove();
  }, [onDismiss, step, visible]);

  const handleCloseWithAnimation = () => {
    if (isLoading) return;
    triggerLightHaptic();
    translateY.value = withTiming(480, { duration: 180 }, (finished) => {
      if (finished) runOnJS(onDismiss)();
    });
  };

  const panGesture = Gesture.Pan()
    .enabled(!isLoading)
    .activeOffsetY([6, 6])
    .onUpdate((e) => {
      if (e.translationY > 0) {
        translateY.value = e.translationY;
      } else {
        translateY.value = e.translationY * 0.14;
      }
    })
    .onEnd((e) => {
      if (e.translationY > 85 || e.velocityY > 560) {
        translateY.value = withTiming(480, { duration: 170 }, (finished) => {
          if (finished) runOnJS(onDismiss)();
        });
      } else {
        translateY.value = withSpring(0, { damping: 20, stiffness: 260 });
      }
    });

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const googleAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: googleScale.value }],
  }));

  const phoneBtnAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: phoneBtnScale.value }],
  }));

  if (!pendingAction) return null;

  const contextHeadline =
    pendingAction.type === 'drop'
      ? `Drop into ${pendingAction.channel.title}`
      : pendingAction.type === 'create'
        ? 'Sign in to launch a new Loom'
        : pendingAction.type === 'profile'
          ? 'Claim Your Architect Identity'
          : pendingAction.type === 'follow'
            ? `Sign in to follow ${pendingAction.creatorHandle}`
            : pendingAction.type === 'follow_to_drop'
              ? `Follow ${pendingAction.creatorHandle} to drop`
              : pendingAction.type === 'tune_in'
                ? `Sign in to Tune In to ${pendingAction.channel.title}`
                : 'Spark this Drop';

  const completeSignIn = (authMethod: 'google' | 'phone') => {
    triggerMediumHaptic();
    const user: LoomUser = {
      ...DEFAULT_SIGNED_IN_USER,
      authMethod,
    };
    onAuthenticated(user, pendingAction);
  };

  const handleGooglePress = () => {
    if (isLoading) return;
    triggerLightHaptic();
    setIsLoading('google');
    setErrorMsg(null);
    authTimerRef.current = setTimeout(() => {
      setIsLoading(null);
      completeSignIn('google');
    }, 400);
  };

  const handleOpenPhone = () => {
    if (isLoading) return;
    triggerLightHaptic();
    setErrorMsg(null);
    setStep('phone');
  };

  const handleSendCode = () => {
    if (isLoading) return;
    const digits = phoneInput.replace(/\D/g, '');
    if (digits.length < 6) {
      setErrorMsg('Enter at least 6 digits (or tap Demo to test).');
      return;
    }
    triggerLightHaptic();
    setErrorMsg(null);
    setIsLoading('send');
    authTimerRef.current = setTimeout(() => {
      setIsLoading(null);
      setOtpInput('');
      setStep('otp');
    }, 320);
  };

  const handleVerifyOtp = (codeValue?: string) => {
    if (isLoading) return;
    const code = (codeValue ?? otpInput).replace(/\D/g, '');
    if (code.length < 4) {
      setErrorMsg('Enter the 4-digit confirmation code.');
      return;
    }
    triggerLightHaptic();
    setErrorMsg(null);
    setIsLoading('verify');
    authTimerRef.current = setTimeout(() => {
      setIsLoading(null);
      completeSignIn('phone');
    }, 350);
  };

  const handleOtpChange = (val: string) => {
    const cleaned = val.replace(/\D/g, '').slice(0, 4);
    setOtpInput(cleaned);
    setErrorMsg(null);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.overlayRoot}
      pointerEvents="box-none"
    >
      {/* Translucent Dark Scrim keeping active CTA visibly dimmed behind */}
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handleCloseWithAnimation}
          accessibilityLabel="Dismiss sign in sheet"
        />
      </Animated.View>

      <GestureDetector gesture={panGesture}>
        <Animated.View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, 16) + 12 },
            sheetStyle,
          ]}
        >
          {/* Centered Drag Handle */}
          <View style={styles.handleBar} />

          {/* Header Row with Loom Mark + Explicit Top-Right Close */}
          <View style={styles.topRow}>
            <View style={styles.brandChip}>
              <LoomMark size={20} idPrefix="auth-sheet-mark" />
              <Text style={styles.brandChipText}>LOOM · 1-TAP JOIN</Text>
            </View>

            <Pressable
              onPress={handleCloseWithAnimation}
              style={styles.closeBtn}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close sign in sheet"
            >
              <CloseIcon size={18} color={COLORS.zincLight} />
            </Pressable>
          </View>

          {/* Dynamic Context Headline */}
          <Text style={styles.headline}>{contextHeadline}</Text>
          <Text style={styles.subtext}>
            One tap to join. Keep scrolling right where you left off.
          </Text>

          {/* Step 1: 1-Tap Sign-In Options */}
          {step === 'options' && (
            <View style={styles.controlsStack}>
              <Pressable
                onPress={handleGooglePress}
                onPressIn={() => {
                  googleScale.value = withSpring(0.97, { damping: 16, stiffness: 360 });
                }}
                onPressOut={() => {
                  googleScale.value = withSpring(1, { damping: 14, stiffness: 280 });
                }}
                disabled={isLoading !== null}
                accessibilityRole="button"
                accessibilityLabel="Continue with Google"
              >
                <Animated.View style={[styles.googleBtn, googleAnimStyle]}>
                  {isLoading === 'google' ? (
                    <ActivityIndicator size="small" color={COLORS.obsidian} />
                  ) : (
                    <GoogleGIcon size={20} />
                  )}
                  <Text style={styles.googleBtnText}>
                    {isLoading === 'google'
                      ? 'Joining as @you...'
                      : 'Continue with Google'}
                  </Text>
                </Animated.View>
              </Pressable>

              <Pressable
                onPress={handleOpenPhone}
                onPressIn={() => {
                  phoneBtnScale.value = withSpring(0.97, { damping: 16, stiffness: 360 });
                }}
                onPressOut={() => {
                  phoneBtnScale.value = withSpring(1, { damping: 14, stiffness: 280 });
                }}
                disabled={isLoading !== null}
                accessibilityRole="button"
                accessibilityLabel="Continue with Phone"
              >
                <Animated.View style={[styles.phoneBtn, phoneBtnAnimStyle]}>
                  <PhoneIcon size={18} color={COLORS.white} />
                  <Text style={styles.phoneBtnText}>Continue with Phone</Text>
                </Animated.View>
              </Pressable>
            </View>
          )}

          {/* Step 2A: Inline Phone Entry (keyboard-pinned) */}
          {step === 'phone' && (
            <View style={styles.inlineFlow}>
              <View style={styles.inlineHeaderRow}>
                <Pressable
                  onPress={() => {
                    setStep('options');
                    setErrorMsg(null);
                  }}
                  style={styles.backLinkBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Back to sign in options"
                >
                  <ArrowLeftIcon size={15} color={COLORS.zincLight} />
                  <Text style={styles.backLinkText}>Back</Text>
                </Pressable>
                <Text style={styles.stepIndicator}>Step 1 of 2</Text>
              </View>

              <View style={styles.inputShell}>
                <TextInput
                  value={phoneInput}
                  onChangeText={(txt) => {
                    setPhoneInput(txt);
                    setErrorMsg(null);
                  }}
                  placeholder="+880 1712 345 678"
                  placeholderTextColor={COLORS.zincDim}
                  keyboardType="phone-pad"
                  autoFocus
                  style={styles.textInput}
                  returnKeyType="done"
                  onSubmitEditing={handleSendCode}
                />
                <Pressable
                  onPress={() => {
                    setPhoneInput('+880 1712 345 678');
                    setErrorMsg(null);
                  }}
                  style={styles.demoChip}
                  accessibilityRole="button"
                  accessibilityLabel="Fill demo phone number"
                >
                  <Text style={styles.demoChipText}>Demo</Text>
                </Pressable>
              </View>

              {errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}

              <Pressable
                onPress={handleSendCode}
                disabled={isLoading !== null}
                style={({ pressed }) => [
                  styles.primarySubmitBtn,
                  pressed && styles.pressedSubmit,
                ]}
                accessibilityRole="button"
              >
                {isLoading === 'send' ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Text style={styles.primarySubmitText}>Send Code</Text>
                )}
              </Pressable>
            </View>
          )}

          {/* Step 2B: Inline 4-Digit Mock OTP Confirmation */}
          {step === 'otp' && (
            <View style={styles.inlineFlow}>
              <View style={styles.inlineHeaderRow}>
                <Pressable
                  onPress={() => {
                    setStep('phone');
                    setErrorMsg(null);
                  }}
                  style={styles.backLinkBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Change phone number"
                >
                  <ArrowLeftIcon size={15} color={COLORS.zincLight} />
                  <Text style={styles.backLinkText}>
                    {phoneInput || '+880 1712 345 678'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => handleOtpChange('1234')}
                  style={styles.demoChip}
                  accessibilityRole="button"
                  accessibilityLabel="Autofill demo OTP 1234"
                >
                  <Text style={styles.demoChipText}>Use 1234</Text>
                </Pressable>
              </View>

              <Pressable
                onPress={() => otpInputRef.current?.focus()}
                style={styles.otpContainer}
              >
                {[0, 1, 2, 3].map((idx) => {
                  const char = otpInput[idx] ?? '';
                  const isFocusedBox =
                    otpInput.length === idx ||
                    (otpInput.length === 4 && idx === 3);
                  return (
                    <View
                      key={idx}
                      style={[
                        styles.otpDigitBox,
                        char !== '' && styles.otpDigitBoxFilled,
                        isFocusedBox && styles.otpDigitBoxActive,
                      ]}
                    >
                      <Text style={styles.otpDigitText}>{char}</Text>
                    </View>
                  );
                })}
                <TextInput
                  ref={otpInputRef}
                  value={otpInput}
                  onChangeText={handleOtpChange}
                  keyboardType="number-pad"
                  maxLength={4}
                  autoFocus
                  textContentType="oneTimeCode"
                  style={styles.hiddenOtpInput}
                  returnKeyType="done"
                  onSubmitEditing={() => handleVerifyOtp()}
                />
              </Pressable>

              {errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}

              <Pressable
                onPress={() => handleVerifyOtp()}
                disabled={isLoading !== null || otpInput.length < 4}
                style={({ pressed }) => [
                  styles.primarySubmitBtn,
                  otpInput.length < 4 && styles.primarySubmitDisabled,
                  pressed && otpInput.length === 4 && styles.pressedSubmit,
                ]}
                accessibilityRole="button"
              >
                {isLoading === 'verify' ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Text style={styles.primarySubmitText}>Verify & Join</Text>
                )}
              </Pressable>
            </View>
          )}
        </Animated.View>
      </GestureDetector>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  overlayRoot: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'flex-end',
    zIndex: 86,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.56)',
  },
  sheet: {
    backgroundColor: 'rgba(18, 18, 22, 0.96)',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: COLORS.glassBorder,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  handleBar: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    marginBottom: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  brandChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
  },
  brandChipText: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    letterSpacing: 0.75,
    color: COLORS.zincLight,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -6,
  },
  headline: {
    fontFamily: FONTS.extraBold,
    fontSize: 21,
    lineHeight: 27,
    color: COLORS.white,
    letterSpacing: -0.2,
  },
  subtext: {
    marginTop: 6,
    fontFamily: FONTS.regular,
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.zincMuted,
  },
  controlsStack: {
    marginTop: 22,
    gap: 12,
  },
  googleBtn: {
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 20,
  },
  googleBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: COLORS.obsidian,
    letterSpacing: 0.1,
  },
  phoneBtn: {
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.glassSurfaceSheet,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 20,
  },
  phoneBtnText: {
    fontFamily: FONTS.semiBold,
    fontSize: 15,
    color: COLORS.white,
  },
  inlineFlow: {
    marginTop: 18,
    gap: 12,
  },
  inlineHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingRight: 10,
  },
  backLinkText: {
    fontFamily: FONTS.semiBold,
    fontSize: 13.5,
    color: COLORS.zincLight,
  },
  stepIndicator: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: COLORS.zincMuted,
  },
  inputShell: {
    height: 52,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    paddingRight: 10,
    gap: 8,
  },
  textInput: {
    flex: 1,
    fontFamily: FONTS.semiBold,
    fontSize: 16,
    color: COLORS.white,
    paddingVertical: 10,
  },
  demoChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 79, 43, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255, 122, 89, 0.45)',
  },
  demoChipText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
    color: COLORS.coralGlow,
  },
  otpContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    position: 'relative',
  },
  otpDigitBox: {
    flex: 1,
    height: 56,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpDigitBoxFilled: {
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  otpDigitBoxActive: {
    borderColor: COLORS.coral,
  },
  otpDigitText: {
    fontFamily: FONTS.extraBold,
    fontSize: 22,
    color: COLORS.white,
  },
  hiddenOtpInput: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.02,
    color: 'transparent',
    fontSize: 22,
  },
  errorText: {
    fontFamily: FONTS.medium,
    fontSize: 12.5,
    color: COLORS.coralGlow,
  },
  primarySubmitBtn: {
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.coral,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  primarySubmitDisabled: {
    backgroundColor: 'rgba(255, 79, 43, 0.35)',
  },
  pressedSubmit: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  primarySubmitText: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: COLORS.white,
    letterSpacing: 0.2,
  },
});
