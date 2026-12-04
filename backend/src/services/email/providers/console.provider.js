export const send = async ({ to, subject, text }) => {
  console.log(`\n[EMAIL:console] To: ${to}\nSubject: ${subject}\n${text}\n`);
  return { messageId: 'console' };
};