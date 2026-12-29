import os
import time
import contextlib

LOCK_DIR = r"C:\Users\ahmis\.gemini\antigravity\brain\c44c44f8-ae52-44d7-8ed8-7df8afa2064b\scratch\blender_gpu.lock"
STALE_SECONDS = 240.0


@contextlib.contextmanager
def blender_lock(timeout: float = 300.0):
    """Atomic directory mutex serializing Blender CLI GPU/Cycles jobs across parallel agents."""
    os.makedirs(os.path.dirname(LOCK_DIR), exist_ok=True)
    start = time.monotonic()
    acquired = False
    while True:
        try:
            os.mkdir(LOCK_DIR)
            with open(os.path.join(LOCK_DIR, "pid.txt"), "w", encoding="utf-8") as fh:
                fh.write(f"{os.getpid()}\n{time.time():.3f}\n")
            acquired = True
            break
        except FileExistsError:
            try:
                age = time.time() - os.path.getmtime(LOCK_DIR)
                if age > STALE_SECONDS:
                    pid_file = os.path.join(LOCK_DIR, "pid.txt")
                    if os.path.exists(pid_file):
                        os.remove(pid_file)
                    os.rmdir(LOCK_DIR)
                    continue
            except OSError:
                pass
            if (time.monotonic() - start) >= timeout:
                raise TimeoutError(f"Timed out waiting {timeout}s for Blender GPU lock at {LOCK_DIR}")
            time.sleep(0.5)
    try:
        yield LOCK_DIR
    finally:
        if acquired:
            try:
                pid_file = os.path.join(LOCK_DIR, "pid.txt")
                if os.path.exists(pid_file):
                    os.remove(pid_file)
                os.rmdir(LOCK_DIR)
            except OSError:
                pass
