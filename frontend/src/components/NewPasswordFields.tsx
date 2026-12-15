import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { checkPassword, isPasswordValid } from '@/utils/validation';

import { RequirementRow } from './FormBits';
import { TextField, type TextInputHandle } from './TextField';

export type NewPasswordErrors = { password?: string; confirm?: string };

/** The same rules as sign-up. Returns an empty object when both fields are good. */
export function validateNewPassword(password: string, confirm: string): NewPasswordErrors {
  if (!isPasswordValid(password)) return { password: 'Hindi pa naaabot ang lahat ng requirements sa ibaba.' };
  if (confirm !== password) return { confirm: 'Hindi magkapareho ang mga password.' };
  return {};
}

type Props = {
  password: string;
  confirm: string;
  onChangePassword: (value: string) => void;
  onChangeConfirm: (value: string) => void;
  errors: NewPasswordErrors;
  editable: boolean;
  onSubmit: () => void;
};

/** New password with its live requirements, then confirm password. */
export function NewPasswordFields({
  password,
  confirm,
  onChangePassword,
  onChangeConfirm,
  errors,
  editable,
  onSubmit,
}: Props) {
  const confirmRef = useRef<TextInputHandle>(null);
  const checks = checkPassword(password);

  return (
    <View>
      <TextField
        label="New password"
        placeholder="At least 8 characters"
        password
        value={password}
        onChangeText={onChangePassword}
        error={errors.password}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        onSubmitEditing={() => confirmRef.current?.focus()}
        submitBehavior="submit"
        editable={editable}
      />
      <View style={styles.requirements}>
        <RequirementRow met={checks.length}>At least 8 characters</RequirementRow>
        <RequirementRow met={checks.number}>At least 1 number</RequirementRow>
        <RequirementRow met={checks.letter}>At least 1 letter</RequirementRow>
      </View>

      <View style={styles.confirm}>
        <TextField
          label="Confirm password"
          placeholder="Type it again"
          password
          inputRef={confirmRef}
          value={confirm}
          onChangeText={onChangeConfirm}
          error={errors.confirm}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="done"
          onSubmitEditing={onSubmit}
          editable={editable}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  requirements: { marginTop: 14, gap: 6 },
  confirm: { marginTop: 22 },
});
