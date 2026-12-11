import { useAppTheme } from "@/hooks/useAppTheme";
import React, { type ComponentRef, forwardRef } from "react";
import {
  Platform,
  StyleSheet,
  TextInput,
  type TextInputProps,
} from "react-native";

export interface CustomTextInputProps extends TextInputProps {}

export const CustomTextInput = forwardRef<
  ComponentRef<typeof TextInput>,
  CustomTextInputProps
>(({ style, placeholderTextColor, keyboardAppearance, ...rest }, ref) => {
  const { isDark, colors } = useAppTheme();

  return (
    <TextInput
      ref={ref}
      style={[styles.input, { color: colors.text }, style]}
      placeholderTextColor={placeholderTextColor ?? colors.placeholder}
      keyboardAppearance={keyboardAppearance ?? (isDark ? "dark" : "light")}
      {...rest}
    />
  );
});

CustomTextInput.displayName = "CustomTextInput";

// Export alias for developer convenience
export const AlignedTextInput = CustomTextInput;

const styles = StyleSheet.create({
  input: {
    fontFamily: "KumbhSans-Regular",
    fontSize: 15,
    color: "#111827",
    paddingTop: 0,
    paddingBottom: 0,
    paddingHorizontal: 0,
    textAlignVertical: "center",
    ...Platform.select({
      android: {
        includeFontPadding: false,
      },
    }),
  },
});

export default CustomTextInput;
