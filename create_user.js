// Create a login:  node create_user.js you@example.com
require("dotenv").config({ path: ".env.local", quiet: true });
const readline = require("readline");
const { createClient } = require("@supabase/supabase-js");

function askPassword() {
  if (process.env.NEW_USER_PASSWORD) return Promise.resolve(process.env.NEW_USER_PASSWORD);
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  return new Promise((resolve) => {
    rl.question("Password (8+ characters): ", (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
    rl._writeToOutput = () => {}; // do not echo what is typed
  });
}

(async () => {
  const email = process.argv[2];
  if (!email) throw new Error("Usage: node create_user.js you@example.com");

  const password = await askPassword();
  if (password.length < 8) throw new Error("Password must be at least 8 characters");

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });
  const { error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { role: "analyst" },
  });
  if (error) throw error;
  console.log("Login created. Sign in at http://localhost:3000/login");
})().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
