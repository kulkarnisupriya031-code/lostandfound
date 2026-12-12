import { requireSupabase } from './supabaseClient.ts';

export async function submitContactInquiry(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  const client = requireSupabase();
  const { error } = await client.from('contact_messages').insert({
    name: input.name.trim(),
    email: input.email.trim(),
    subject: input.subject.trim(),
    message: input.message.trim(),
  });
  if (error) throw new Error(error.message);
}
