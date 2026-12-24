import React, { useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  ThemeBorderRadius,
  ThemeBorderWidth,
  ThemeColors,
  ThemeFonts,
  ThemeShadow,
  ThemeSpacing,
} from '../constants/theme';

interface SearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  onFocus?: () => void;
  onClear?: () => void;
  onSubmit?: (text: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  showShortcutHint?: boolean;
}

/**
 * 21st.dev command-input pattern adapted to React Native.
 * Uses high-contrast #171717 ink border with offset shadow on focus (no pale yellow focus wash).
 * Supports `/` keyboard shortcut on web when `showShortcutHint` is enabled.
 */
export function SearchBar({
  value,
  onChangeText,
  onFocus,
  onClear,
  onSubmit,
  placeholder = 'Search jobs, departments, exams...',
  autoFocus = false,
  showShortcutHint = false,
}: SearchBarProps) {
  const inputRef = useRef<TextInput>(null);
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!showShortcutHint || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;
      if (!isTyping && e.key === '/') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showShortcutHint]);

  return (
    <View style={[styles.container, isFocused && styles.containerFocused]}>
      <Ionicons
        name="search-outline"
        size={19}
        color={isFocused ? ThemeColors.textPrimary : ThemeColors.textMuted}
        style={styles.icon}
      />
      <TextInput
        ref={inputRef}
        style={[
          styles.input,
          Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
        ]}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => {
          setIsFocused(true);
          onFocus?.();
        }}
        onBlur={() => setIsFocused(false)}
        onSubmitEditing={() => onSubmit?.(value)}
        placeholder={placeholder}
        placeholderTextColor={ThemeColors.textMuted}
        autoFocus={autoFocus}
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel={placeholder}
      />
      {value.length > 0 ? (
        <Pressable
          onPress={() => {
            onChangeText('');
            onClear?.();
            inputRef.current?.focus();
          }}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          style={styles.clearBtn}
        >
          <Ionicons name="close" size={16} color={ThemeColors.textPrimary} />
        </Pressable>
      ) : showShortcutHint && Platform.OS === 'web' ? (
        <View style={styles.kbd}>
          <Text style={styles.kbdText}>/</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    backgroundColor: ThemeColors.surface,
    borderRadius: ThemeBorderRadius.md,
    borderWidth: ThemeBorderWidth.default,
    borderColor: ThemeColors.border,
    paddingHorizontal: ThemeSpacing.md,
    gap: ThemeSpacing.sm,
    ...ThemeShadow.xs,
  },
  containerFocused: {
    backgroundColor: ThemeColors.surfaceFocus,
    ...ThemeShadow.button,
  },
  icon: {
    flexShrink: 0,
  },
  input: {
    flex: 1,
    color: ThemeColors.textPrimary,
    fontFamily: ThemeFonts.medium,
    fontSize: ThemeFonts.sizes.md,
    paddingVertical: 10,
    minWidth: 0,
  },
  clearBtn: {
    width: 28,
    height: 28,
    borderRadius: ThemeBorderRadius.full,
    backgroundColor: ThemeColors.surfaceSecondary,
    borderWidth: ThemeBorderWidth.control,
    borderColor: ThemeColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kbd: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: ThemeBorderRadius.xs,
    borderWidth: ThemeBorderWidth.control,
    borderColor: ThemeColors.borderSubtle,
    backgroundColor: ThemeColors.surfaceSecondary,
  },
  kbdText: {
    fontFamily: ThemeFonts.display,
    fontSize: 11,
    color: ThemeColors.textMuted,
  },
});
