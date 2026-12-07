import { redirect } from 'next/navigation';
import { nguoiDung, laNoiBo } from '@/lib/supabase/server';

export default async function Home() {
  const { profile } = await nguoiDung();
  redirect(laNoiBo(profile?.vai_tro) ? '/dinh-muc' : '/bao-gia');
}
