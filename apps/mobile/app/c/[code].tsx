import { useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { sanitizeRoomCode } from '../../src/server-client';

export default function DeepLinkRedirect() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const router = useRouter();

  useEffect(() => {
    const clean = sanitizeRoomCode(code ?? 'K7M2');
    router.replace({ pathname: '/circle/[code]', params: { code: clean } });
  }, [code, router]);

  return null;
}
