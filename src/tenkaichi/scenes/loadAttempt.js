// One attempt at loading a stage. It ends ready or failed, or is thrown away when the player
// leaves first.

// load() returns { ready, dispose } as loadAssets does, or throws
export function startLoad(load, { ready, failed }) {
  let attempt = null, left = false;

  async function run() {
    attempt = load();
    const assets = await attempt.ready;
    if (!left) ready(assets);
  }

  run().catch(error => {
    attempt?.dispose();
    if (!left) failed(error);
  });

  return {
    leave() {
      left = true;
      attempt?.dispose();
    },
  };
}
