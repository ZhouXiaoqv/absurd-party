module.exports = {
  apps: [{
    name: 'absurd-party',
    script: 'server/index.js',
    cwd: __dirname,
    exec_mode: 'fork',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '300M',
    env: {
      NODE_ENV: 'production',
      PORT: 5100,
    },
  }],
};
