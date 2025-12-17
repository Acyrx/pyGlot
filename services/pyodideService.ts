declare global {
  interface Window {
    loadPyodide: any;
  }
}

let pyodideInstance: any = null;

export const initializePyodide = async () => {
  if (!pyodideInstance) {
    if (typeof window.loadPyodide === 'function') {
      pyodideInstance = await window.loadPyodide();
      // Pre-load micropip for package management if needed later
      await pyodideInstance.loadPackage('micropip');
    } else {
      throw new Error('Pyodide script not loaded.');
    }
  }
  return pyodideInstance;
};

export const runPythonCode = async (code: string): Promise<{ output: string; error: string }> => {
  try {
    const pyodide = await initializePyodide();

    // Redirect stdout and stderr to capture output
    // We use python's io.StringIO to capture print statements
    pyodide.runPython(`
import sys
import io
sys.stdout = io.StringIO()
sys.stderr = io.StringIO()
    `);

    // Run the user code
    // Using runPythonAsync to support top-level await if the user uses asyncio
    await pyodide.runPythonAsync(code);

    // Retrieve the captured output
    const stdout = pyodide.runPython('sys.stdout.getvalue()');
    const stderr = pyodide.runPython('sys.stderr.getvalue()');

    return { output: stdout, error: stderr };
  } catch (err: any) {
    console.error('Python execution error:', err);
    return { output: '', error: err.toString() };
  }
};
