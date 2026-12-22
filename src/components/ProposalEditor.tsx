import { useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { updateProposal } from '@/lib/proposals';
import { colors, radius } from '@/theme';

/**
 * The saved proposal is HTML (service templates or AI), so it is edited in a WebView to keep its headings, lists and tables.
 * The content is shown with scripts and links blocked: only the page below can talk to the app.
 */
const page = (html: string) => `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src https: data:; form-action 'none'; base-uri 'none'" />
<style>
  body { margin: 0; padding: 12px; font: 15px/1.5 -apple-system, Roboto, sans-serif; color: #0f172a; word-wrap: break-word; }
  #doc { outline: none; min-height: 90vh; }
  img, table { max-width: 100%; height: auto; }
  table { border-collapse: collapse; }
  td, th { border: 1px solid #e2e8f0; padding: 4px 6px; }
  .break-before-page { border-top: 2px dashed #cbd5e1; margin-top: 16px; padding-top: 8px; }
</style>
</head>
<body><div id="doc" contenteditable="true">${html}</div></body>
</html>`;

// Sends the edited HTML to the app after every change.
const REPORT_CHANGES = `
  document.getElementById('doc').addEventListener('input', function (e) {
    window.ReactNativeWebView.postMessage(e.currentTarget.innerHTML);
  });
  true;
`;

/** Full-height sheet to edit one saved proposal (PATCH /proposals/:id). Mount it only while editing. */
export function ProposalEditor({
  proposal,
  onClose,
  onSaved,
}: {
  proposal: { _id: string; aiContent: string; status: string };
  onClose: () => void;
  onSaved: () => void;
}) {
  // Built once: a new source would reload the WebView and lose what was typed.
  const [source] = useState(() => ({ html: page(proposal.aiContent) }));
  const edited = useRef<string | null>(null);
  const [changed, setChanged] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const close = () => {
    if (saving) return;
    if (!changed) return onClose();
    Alert.alert('Discard changes?', 'Your edits to this proposal are not saved.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: onClose },
    ]);
  };

  const save = async () => {
    const html = edited.current;
    if (html === null) return;
    // An emptied proposal would leave the customer a blank page.
    if (!html.replace(/<[^>]+>|&nbsp;/g, '').trim()) return setError('The proposal cannot be empty.');
    setSaving(true);
    setError('');
    try {
      await updateProposal(proposal._id, html);
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  return (
    <Sheet visible title="Edit proposal" onClose={close} fullHeight>
      {proposal.status === 'SENT' || proposal.status === 'ACCEPTED' ? (
        <AppText variant="caption" color="warning">
          Already sent: the customer&apos;s link shows your changes as soon as you save.
        </AppText>
      ) : null}
      <View style={styles.editor}>
        <WebView
          source={source}
          // Every address has to reach the rule below: the library opens one that fails originWhitelist in the phone's
          // browser (or another app) without asking us.
          originWhitelist={['*']}
          onShouldStartLoadWithRequest={(request) => request.url === 'about:blank'}
          injectedJavaScript={REPORT_CHANGES}
          onMessage={(event) => {
            edited.current = event.nativeEvent.data;
            setChanged(true);
          }}
        />
      </View>
      {error ? (
        <AppText variant="label" color="danger">
          {error}
        </AppText>
      ) : null}
      <Button label={saving ? 'Saving…' : 'Save changes'} loading={saving} disabled={!changed || saving} onPress={save} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  editor: { flex: 1, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, borderRadius: radius.md },
});
