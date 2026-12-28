import React from 'react';
import { useRouter, type Href } from 'expo-router';
import { Message } from '../src/far/Message';
import { Btn } from '../src/far/ui';

export default function NotFound() {
  const router = useRouter(), home = () => router.replace('/' as Href);
  return <Message title="Wrong turn" sub="There is no page at this address." onBack={home}><Btn grow label="Go to Waywarrd" onPress={home} /></Message>;
}
