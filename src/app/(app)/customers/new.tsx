import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Field, Header, Segmented } from '@/components/ui/layout';
import { SelectField } from '@/components/ui/SelectField';
import { api } from '@/lib/api';
import { createCustomer, fetchCategoryNames } from '@/lib/customers';
import { channelOf, EMPTY_CUSTOMER, NewCustomer, NewCustomerErrors, validateCustomer } from '@/lib/newCustomer';
import { codeForLabel, COUNTRY_LABELS, DEFAULT_CALLING_CODE, labelForCode } from '@/lib/phone';
import { colors } from '@/theme';

const CHANNELS = ['WhatsApp', 'Email'];

export default function AddCustomer() {
  const router = useRouter();
  const [v, setV] = useState<NewCustomer>(EMPTY_CUSTOMER);
  const [errors, setErrors] = useState<NewCustomerErrors>({});
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [cities, setCities] = useState<string[]>([]);

  // Without these lists the user can still type a new category or city.
  useEffect(() => {
    fetchCategoryNames()
      .then(setCategories)
      .catch(() => {});
    api<string[]>('/leads/cities')
      .then(setCities)
      .catch(() => {});
  }, []);

  const update = (patch: Partial<NewCustomer>) => {
    const next = { ...v, ...patch };
    setV(next);
    if (touched) setErrors(validateCustomer(next));
  };
  const set = (key: keyof NewCustomer) => (value: string) => update({ [key]: value });

  const channel = channelOf(v);

  const submit = async () => {
    setTouched(true);
    const found = validateCustomer(v);
    setErrors(found);
    setServerError('');
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      const made = await createCustomer(v, categories);
      router.replace({ pathname: '/customers/[id]', params: { id: made._id } });
    } catch (e) {
      setServerError((e as Error).message);
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <Header title="Add customer" subtitle="This customer will be assigned to you" back />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Field label="Contact name" required icon="user" placeholder="Full name" value={v.contactName} onChangeText={set('contactName')} error={errors.contactName} autoCapitalize="words" />
          <Field label="Business name" required placeholder="e.g. Sharma Traders" value={v.businessName} onChangeText={set('businessName')} error={errors.businessName} autoCapitalize="words" />
          <SelectField label="Category" required icon="briefcase" value={v.category} options={categories} onChange={set('category')} error={errors.category} addLabel="category" />

          <AppText variant="label" color="textSubtle" weight="600" style={styles.group}>
            PREFERRED CHANNEL
          </AppText>
          <Segmented items={CHANNELS} value={channel === 'EMAIL' ? 'Email' : 'WhatsApp'} onChange={(c) => update({ communicationChannel: c === 'Email' ? 'EMAIL' : 'WHATSAPP' })} />
          <SelectField label="Country code" icon="globe" value={labelForCode(v.countryCode)} options={COUNTRY_LABELS} onChange={(label) => set('countryCode')(codeForLabel(label))} />
          <Field
            label="Mobile"
            required={channel === 'WHATSAPP'}
            icon="phone"
            placeholder={(v.countryCode || DEFAULT_CALLING_CODE) === DEFAULT_CALLING_CODE ? '10-digit number' : 'Mobile number'}
            value={v.mobile}
            onChangeText={(t) => set('mobile')(t.replace(/\D/g, ''))}
            keyboardType="phone-pad"
            maxLength={15}
            error={errors.mobile}
          />
          <Field label="Email" required={channel === 'EMAIL'} icon="mail" placeholder="name@company.com" value={v.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" error={errors.email} />

          <AppText variant="label" color="textSubtle" weight="600" style={styles.group}>
            ADDRESS
          </AppText>
          <Field label="Address" placeholder="Building, street and locality (optional)" multiline maxLength={500} value={v.address} onChangeText={set('address')} />
          <SelectField label="City" required icon="pin" value={v.city} options={cities} onChange={set('city')} error={errors.city} addLabel="city" />
          <Field label="PIN / postal code" placeholder="Optional" maxLength={16} value={v.pinCode} onChangeText={set('pinCode')} error={errors.pinCode} />

          {serverError ? (
            <View style={styles.serverError}>
              <Icon name="alert" size={16} color="danger" />
              <AppText variant="label" color="danger" style={{ flex: 1 }}>
                {serverError}
              </AppText>
            </View>
          ) : null}
        </ScrollView>
        <View style={styles.footer}>
          <Button label={saving ? 'Saving…' : 'Add customer'} icon="check" flex loading={saving} onPress={submit} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, paddingTop: 4, gap: 14 },
  group: { marginTop: 6, letterSpacing: 0.6 },
  footer: { flexDirection: 'row', padding: 20, paddingTop: 12, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  serverError: { flexDirection: 'row', gap: 8, alignItems: 'center', padding: 12, borderRadius: 12, backgroundColor: colors.dangerSoft },
});
