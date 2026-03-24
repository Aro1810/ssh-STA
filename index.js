#!/usr/bin/env node
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const os = require("os");
const readline = require("readline");

// terminal colors
const cyan = "\x1b[36m";
const green = "\x1b[32m";
const yellow = "\x1b[33m";
const magenta = "\x1b[35m";
const bold = "\x1b[1m";
const reset = "\x1b[0m";

const sshDir = path.join(os.homedir(), ".ssh");
const desktopPath = path.join(os.homedir(), "Desktop");

// Fallback logic: If Desktop doesn't exist, use current directory
const targetBaseDir = fs.existsSync(desktopPath) ? desktopPath : process.cwd();
const keyExportDir = path.join(targetBaseDir, "STA_SSH_KEYS");

const configPath = path.join(sshDir, "config");
const zshrcPath = path.join(os.homedir(), ".zshrc");
const keyPath = path.join(sshDir, "id_ed25519");
const pubKeyPath = `${keyPath}.pub`;
const certPath = `${keyPath}-cert.pub`;
const portalUrl = "https://setup.cs.st-andrews.ac.uk/cgi-bin/certs/certs.cgi";

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function printCheatSheet() {
  console.log(`\n${bold}${cyan}CS SSH CHEAT SHEET:${reset}`);
  console.log(`${cyan}--------------------------------------${reset}`);
  console.log(`${bold}1. START TUNNEL:${reset}  Type ${green}'sshj'${reset}`);
  console.log(
    `${bold}2. CONNECT LAB:${reset}   Type ${green}'ssh uni'${reset}`,
  );
  console.log(
    `${bold}3. STOP TUNNEL:${reset}    Type ${green}'sshj-stop'${reset}`,
  );
  console.log(`\n${bold}FIREFOX SETUP (To browse Uni sites):${reset}`);
  console.log("   - Settings > General > Network Settings.");
  console.log("   - Manual proxy -> SOCKS Host: 127.0.0.1 | Port: 8080");
  console.log(`   - ${yellow}Check: 'Proxy DNS when using SOCKS v5'${reset}`);
}

async function run() {
  const args = process.argv.slice(2);
  // Detect if run via 'vote-aro' or 'sta-ssh'
  const binaryName = process.argv[1].includes("vote-aro")
    ? "vote-aro"
    : "sta-ssh";

  // --- MODE: INSTALL CERTIFICATE ---
  if (args[0] === "--install" && args[1]) {
    const certSource = path.resolve(args[1]);
    if (!fs.existsSync(certSource)) {
      console.error(`\n${yellow}Error: Could not find the file at:${reset}`);
      console.error(`${certSource}`);
      console.log(
        `\n${bold}Tip:${reset} Type ${cyan}'npx ${binaryName} --install '${reset} then drag the file into this window.`,
      );
      process.exit(1);
    }

    if (!fs.existsSync(sshDir)) fs.mkdirSync(sshDir, { mode: 0o700 });
    fs.copyFileSync(certSource, certPath);

    console.log(`\n${green}Certificate installed successfully!${reset}`);
    console.log(
      `${bold}${yellow}NOTE: Setup is now COMPLETE. You do not need to run this script again!${reset}`,
    );

    try {
      execSync("ssh-add -D", { stdio: "ignore" });
      execSync(`ssh-add ${keyPath}`, { stdio: "ignore" });
      console.log(`${green}🔑 SSH Agent refreshed.${reset}`);
    } catch (e) {}

    console.log(
      `\n${bold}From now on, just use these commands directly:${reset}`,
    );
    console.log(`  ${cyan}ssh uni${reset}      →  Connect to Lab VM`);
    console.log(
      `  ${cyan}sshj${reset}         →  Start Web Tunnel (Studres/MMS/Gitlab)`,
    );
    console.log(`  ${cyan}sshj-stop${reset}    →  Kill Web Tunnel`);
    console.log(`  ${cyan}ssh jump${reset}     →  Connect to Gateway only`);

    console.log(
      `\n${magenta}${bold}🚀 Thanks for the support! #VoteAro${reset}`,
    );

    console.log(
      `\n${yellow}${bold}TIP:${reset} If commands don't work yet, restart your terminal!`,
    );

    printCheatSheet();
    process.exit(0);
  }

  // --- MODE: INITIAL SETUP ---
  console.log(`\n${bold}${cyan}======================================${reset}`);
  console.log(`${bold}${cyan}      St Andrews CS SSH Setup         ${reset}`);
  console.log(`${bold}${cyan}======================================${reset}\n`);
  console.log(
    `${yellow}Notice: This setup is only required ONCE per year/key.${reset}\n`,
  );

  const uid = await new Promise((resolve) =>
    rl.question(
      `${bold}Enter your University ID (e.g., aa397):${reset} `,
      resolve,
    ),
  );
  if (!uid) process.exit(1);

  if (!fs.existsSync(sshDir)) fs.mkdirSync(sshDir, { mode: 0o700 });

  if (!fs.existsSync(keyPath)) {
    console.log(`${yellow}Generating new SSH key pair...${reset}`);
    execSync(`ssh-keygen -t ed25519 -N "" -f "${keyPath}"`, {
      stdio: "inherit",
    });
  }

  // Safe Export Folder logic
  if (!fs.existsSync(keyExportDir)) fs.mkdirSync(keyExportDir);
  const desktopKeyPath = path.join(keyExportDir, "SUBMIT_THIS_KEY.pub");
  fs.copyFileSync(pubKeyPath, desktopKeyPath);

  // SSH Config & Aliases
  const configEntry = `\nHost uni\n    HostName ${uid}.teaching.cs.st-andrews.ac.uk\n    User ${uid}\n    ProxyJump jump\n\nHost jump\n    HostName jump.cs.st-andrews.ac.uk\n    User ${uid}\n`;
  if (
    !fs.existsSync(configPath) ||
    !fs.readFileSync(configPath, "utf8").includes(`${uid}.teaching`)
  ) {
    fs.appendFileSync(configPath, configEntry);
  }

  const aliases = `\n# St Andrews SSH Shortcuts\nalias sshj='ssh -f -N -D 8080 jump'\nalias sshj-stop='pkill -f \"ssh -f -N -D 8080\"'\n`;
  if (
    fs.existsSync(zshrcPath) &&
    !fs.readFileSync(zshrcPath, "utf8").includes("alias sshj=")
  ) {
    fs.appendFileSync(zshrcPath, aliases);
  }

  const pubKey = fs.readFileSync(pubKeyPath, "utf8").trim();
  try {
    const copyCmd = process.platform === "darwin" ? "pbcopy" : "clip";
    execSync(`echo "${pubKey}" | ${copyCmd}`);
    console.log(`${green}Public key COPIED to clipboard!${reset}`);
  } catch (e) {}

  console.log(`\n${bold}YOUR PUBLIC KEY:${reset}\n${cyan}${pubKey}${reset}`);
  console.log(
    `\n${bold}KEY FILE SAVED TO:${reset}\n${cyan}${desktopKeyPath}${reset}`,
  );

  if (!fs.existsSync(desktopPath)) {
    console.log(
      `${yellow}(Desktop not found, saved to current folder instead)${reset}`,
    );
  }

  console.log(`\n${bold}--- NEXT STEPS ---${reset}`);
  console.log(`1. The Portal will open (or use the link below).`);
  console.log(`2. Log in and request your certificate.`);
  console.log(`3. Check your email for a link to submit your key.`);
  console.log(
    `4. Paste the key or upload the file from ${bold}STA_SSH_KEYS${reset}.`,
  );

  console.log(`\n${bold}Portal URL:${reset} ${cyan}${portalUrl}${reset}`);

  await new Promise((resolve) =>
    rl.question(
      `\n⌨  ${bold}Press ENTER to attempt to open the portal...${reset}`,
      resolve,
    ),
  );

  try {
    execSync(
      `${process.platform === "darwin" ? "open" : "start"} ${portalUrl}`,
    );
  } catch (e) {
    console.log(`\n${yellow}Could not open browser automatically.${reset}`);
    console.log(`Please visit the URL manually: ${cyan}${portalUrl}${reset}`);
  }

  console.log(
    `\n${cyan}------------------------------------------------------------${reset}`,
  );
  console.log(`${bold}FINISH SETUP (After you get the email):${reset}`);
  console.log(`Once you have the cert file, run:`);
  console.log(
    `\n${yellow}npx vote-aro --install ~/Downloads/id_ed25519-cert.pub${reset}`,
  );
  console.log(
    `\n${green}After that, just use 'ssh uni' or 'sshj' directly!${reset}`,
  );
  console.log(
    `${green}You are not required to run this setup script again.${reset}`,
  );
  console.log(
    `${cyan}------------------------------------------------------------${reset}\n`,
  );
  console.log(
    `\n${magenta}${bold}✨ Thanks for your support and vote! ✨${reset}`,
  );
  console.log(`${yellow}🚀 Together, let's make CS better. #VoteAro${reset}`);
  rl.close();
}

run();
