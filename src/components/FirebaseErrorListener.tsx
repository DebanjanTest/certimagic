
'use client';

import { useEffect } from 'react';
import { errorEmitter, AppEvents } from '@/firebase/error-emitter';

// A simple error logger for now. Next.js error overlay will catch thrown errors.
function handleError(error: any) {
    console.error("A Firebase permission error was globally caught:", error);
}

export function FirebaseErrorListener() {
  useEffect(() => {
    // The type argument ensures that 'error' is of type FirestorePermissionError
    const callback: AppEvents['permission-error'] = (error) => {
      // In development, throwing the error makes it visible in the Next.js overlay
      if (process.env.NODE_ENV === 'development') {
        throw error;
      } else {
        // In production, you might want to log to a service instead
        handleError(error);
      }
    };

    errorEmitter.on('permission-error', callback);

    return () => {
      errorEmitter.off('permission-error', callback);
    };
  }, []);

  return null; // This component does not render anything
}

    