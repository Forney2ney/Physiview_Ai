import * as THREE from 'three';

/**
 * Detects CPU/software WebGL renderers (SwiftShader, llvmpipe, Mesa software)
 * via GL renderer string — never browser User-Agent.
 */
export function detectSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext | null): boolean {
  if (!gl) return true;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext
      ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '')
      : String(gl.getParameter(gl.RENDERER) || '');
    return /swiftshader|llvmpipe|softpipe|mesa|software|microsoft basic/i.test(rendererStr);
  } catch {
    return false;
  }
}

/**
 * Waits for WebGL frame retirement via WebGL2 fenceSync + polling before scheduling
 * the next animation frame, preventing software WebGL event-loop starvation.
 */
export function afterDraw(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  onReady: () => void
): () => void {
  let cancelled = false;
  let timerId = 0;

  const isWebGL2 =
    typeof WebGL2RenderingContext !== 'undefined' &&
    gl instanceof WebGL2RenderingContext &&
    typeof gl.fenceSync === 'function';

  if (!isWebGL2) {
    timerId = window.setTimeout(() => {
      if (!cancelled) onReady();
    }, 16);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }

  const gl2 = gl as WebGL2RenderingContext;
  const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!sync) {
    timerId = window.setTimeout(() => {
      if (!cancelled) onReady();
    }, 16);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }

  gl2.flush();
  let polls = 0;
  const check = () => {
    if (cancelled) {
      try {
        gl2.deleteSync(sync);
      } catch {
        // ignore disposed context
      }
      return;
    }
    let status: number;
    try {
      status = gl2.clientWaitSync(sync, 0, 0);
    } catch {
      return;
    }
    if (
      status === gl2.ALREADY_SIGNALED ||
      status === gl2.CONDITION_SATISFIED ||
      polls >= 30
    ) {
      try {
        gl2.deleteSync(sync);
      } catch {
        // ignore
      }
      onReady();
    } else {
      polls += 1;
      timerId = window.setTimeout(check, 16);
    }
  };

  timerId = window.setTimeout(check, 16);
  return () => {
    cancelled = true;
    window.clearTimeout(timerId);
    try {
      gl2.deleteSync(sync);
    } catch {
      // ignore
    }
  };
}

/**
 * Procedural calibrated optical-bench grid texture (CanvasTexture).
 */
export function createOpticalBenchTexture(isDark: boolean): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = isDark ? '#0e1726' : '#eef3f9';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.14)' : 'rgba(29, 78, 216, 0.11)';
    ctx.lineWidth = 1;
    const minor = size / 8;
    for (let i = 0; i <= 8; i++) {
      const p = i * minor;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }

    ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.3)' : 'rgba(29, 78, 216, 0.24)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

/**
 * Subtle brushed-metal bump/roughness texture for machined aluminum lab parts.
 */
export function createBrushedMetalTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y++) {
      const shade = 110 + ((y * 37) % 36);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, size, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}
