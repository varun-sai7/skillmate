async function sendOtp(email, code) {
  // DEV MODE: print the code. We'll replace this with a real email service later.
  console.log(`\n=== OTP for ${email}: ${code} ===\n`);
}
module.exports = { sendOtp };