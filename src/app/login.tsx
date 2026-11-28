import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, typography, radii, shadows } from '../theme/tokens';
import { AuthService, LoginCredentials } from '../services/auth';
import { getLoginErrorMessage, isRetryableLoginError } from '../types/api';

export default function LoginScreen() {
  const { redirect } = useLocalSearchParams<{ redirect?: string }>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('Signing In...');
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const handleLogin = async () => {
    if (isLoading) {
      return;
    }
    if (!email || !password) {
      setLoginError('Please enter both email and password.');
      return;
    }

    setLoginError(null);
    setStatusMessage(null);
    setIsLoading(true);
    setLoadingMessage('Signing In...');
    try {
      const credentials: LoginCredentials = {
        email: email.trim(),
        password,
        ...(requiresTwoFactor && twoFactorCode && { twoFactorCode }),
      };

      const response = await AuthService.login(credentials, {
        onSlowServer: () => {
          if (!isMounted.current) return;
          setLoadingMessage('Server waking up...');
          setStatusMessage(
            'The server is waking up. This can take up to a minute on the first sign-in. Still trying...'
          );
        },
        onRetrying: () => {
          if (!isMounted.current) return;
          setLoadingMessage('Still trying...');
          setStatusMessage('The server is still waking up. Trying once more...');
        },
        onPersisting: () => {
          if (!isMounted.current) return;
          setLoadingMessage('Saving session...');
        },
      });

      if (response.requiresTwoFactor && !requiresTwoFactor) {
        setRequiresTwoFactor(true);
        setStatusMessage('Enter your two-factor code to continue.');
      } else {
        // Admin portal is disabled in this app; see src/config/features.ts.
        const destination =
          typeof redirect === 'string' && redirect.startsWith('/')
            ? decodeURIComponent(redirect)
            : '/profile';
        router.replace(destination);
      }
    } catch (error: unknown) {
      if (__DEV__ && !isRetryableLoginError(error)) {
        console.warn('[LOGIN] Login error:', error instanceof Error ? error.message : error);
      }
      if (isMounted.current) {
        setStatusMessage(null);
        setLoginError(getLoginErrorMessage(error));
      }
    } finally {
      if (isMounted.current) {
        setIsLoading(false);
        setLoadingMessage('Sign In');
      }
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={colors.bg} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          bounces={false}
        >
          <View style={styles.header}>
            <Image
              // eslint-disable-next-line @typescript-eslint/no-require-imports -- Metro static asset
              source={require('../../assets/icon-white.png')}
              style={styles.logo}
              resizeMode="cover"
              accessibilityLabel="241 Runners Awareness logo"
            />
            <Text style={styles.title}>241 Runners Awareness</Text>
            <Text style={styles.subtitle}>Sign in to your account</Text>
          </View>

          <View style={styles.form}>
            <View style={styles.inputContainer}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="Enter your email"
                placeholderTextColor={colors.gray[400]}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Password</Text>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="Enter your password"
                placeholderTextColor={colors.gray[400]}
                secureTextEntry
                autoCapitalize="none"
              />
            </View>

            {requiresTwoFactor && (
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Two-Factor Code</Text>
                <TextInput
                  style={styles.input}
                  value={twoFactorCode}
                  onChangeText={setTwoFactorCode}
                  placeholder="Enter 6-digit code"
                  placeholderTextColor={colors.gray[400]}
                  keyboardType="numeric"
                  maxLength={6}
                />
              </View>
            )}

            <TouchableOpacity
              style={[styles.button, isLoading && styles.buttonDisabled]}
              onPress={handleLogin}
              disabled={isLoading}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Sign In"
            >
              {isLoading ? (
                <View style={styles.buttonContent}>
                  <ActivityIndicator color={colors.white} size="small" />
                  <Text style={styles.buttonText}>{loadingMessage}</Text>
                </View>
              ) : (
                <Text style={styles.buttonText}>Sign In</Text>
              )}
            </TouchableOpacity>

            {isLoading && statusMessage ? (
              <Text style={styles.statusText} accessibilityLiveRegion="polite">
                {statusMessage}
              </Text>
            ) : null}

            {!isLoading && loginError ? (
              <View style={styles.errorBox} accessibilityRole="alert">
                <Text style={styles.errorTitle}>Sign in failed</Text>
                <Text style={styles.errorText}>{loginError}</Text>
                <TouchableOpacity
                  style={styles.retryButton}
                  onPress={handleLogin}
                  accessibilityRole="button"
                  accessibilityLabel="Try Again"
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.retryButtonText}>Try Again</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            <TouchableOpacity
              style={styles.linkButton}
              onPress={() =>
                Alert.alert('Forgot Password', 'Password reset functionality coming soon!')
              }
            >
              <Text style={styles.linkText}>{'Forgot Password?'}</Text>
            </TouchableOpacity>

            <View style={styles.signupSection}>
              <Text style={styles.signupText}>Don't have an account?</Text>
              <TouchableOpacity
                onPress={() => router.push('/signup')}
                hitSlop={{ top: 12, bottom: 12, left: 16, right: 16 }}
                accessibilityRole="button"
                accessibilityLabel="Create Account"
              >
                <Text style={styles.signupLink}>Create Account</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity style={styles.guestMapButton} onPress={() => router.push('/map')}>
              <Text style={styles.guestMapButtonText}>View Public Map (no login required)</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'flex-start',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  logo: {
    width: 112,
    height: 112,
    borderRadius: radii.lg,
    marginBottom: spacing.md,
  },
  title: {
    fontSize: typography.sizes['2xl'],
    fontWeight: typography.weights.bold,
    color: colors.textOnPage,
    marginBottom: spacing.xs,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: typography.sizes.base,
    color: colors.textOnPage,
    opacity: 0.95,
    textAlign: 'center',
  },
  form: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.xl,
    borderWidth: 0,
    ...shadows.card,
  },
  inputContainer: {
    marginBottom: spacing.lg,
  },
  label: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  input: {
    backgroundColor: colors.white,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.md,
    fontSize: typography.sizes.base,
    color: colors.text,
  },
  button: {
    backgroundColor: colors.primary[600],
    borderRadius: radii.md,
    padding: spacing.md,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.lg,
    ...shadows.button,
  },
  buttonDisabled: {
    backgroundColor: colors.gray[600],
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  buttonText: {
    fontSize: typography.sizes.base,
    fontWeight: typography.weights.semibold,
    color: colors.white,
  },
  statusText: {
    marginTop: spacing.md,
    fontSize: typography.sizes.sm,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  errorBox: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: colors.white,
  },
  errorTitle: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
    color: colors.danger,
    marginBottom: spacing.xs,
  },
  errorText: {
    fontSize: typography.sizes.sm,
    color: colors.text,
  },
  retryButton: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.primary[600],
  },
  retryButtonText: {
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.semibold,
    color: colors.white,
  },
  linkButton: {
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  linkText: {
    fontSize: typography.sizes.sm,
    color: colors.primary[600],
  },
  signupSection: {
    alignItems: 'center',
    marginTop: spacing.md,
  },
  signupText: {
    fontSize: typography.sizes.sm,
    color: colors.textMuted,
    marginBottom: spacing.xs,
  },
  signupLink: {
    fontSize: typography.sizes.sm,
    color: colors.primary[600],
    fontWeight: typography.weights.semibold,
  },
  guestMapButton: {
    alignItems: 'center',
    marginTop: spacing.xl,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  guestMapButtonText: {
    fontSize: typography.sizes.sm,
    color: colors.textSecondary,
    fontWeight: typography.weights.semibold,
  },
});
