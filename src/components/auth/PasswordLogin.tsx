import { useState } from 'react';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/layout';
import { useAuth } from '@/store/auth';

/** The user ID and password an Admin gave the employee. */
export function PasswordLogin() {
  const { loginWithPassword } = useAuth();
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const ready = !!userId.trim() && !!password;

  const submit = async () => {
    setError('');
    setBusy(true);
    try {
      await loginWithPassword(userId.trim(), password);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Field large label="User ID" placeholder="Enter your user ID" icon="user" value={userId} onChangeText={setUserId} autoCapitalize="none" maxLength={30} />
      <Field large secure label="Password" icon="lock" value={password} onChangeText={setPassword} autoCapitalize="none" />
      {error ? (
        <AppText variant="label" color="danger">
          {error}
        </AppText>
      ) : null}
      <Button label={busy ? 'Signing in…' : 'Sign in'} onPress={ready && !busy ? submit : undefined} />
      <AppText variant="caption" color="textSubtle" align="center">
        Forgot your password? Ask your Admin for a new one.
      </AppText>
    </>
  );
}
