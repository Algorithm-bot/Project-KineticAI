// Auto-start camera
  useEffect(() => {
    startCamera();
  }, [startCamera]);

  // Reset rep counters when wrong exercise state is cleared (only when transitioning from true to false)
  useEffect(() => {
    const prevMismatchActive = useRef(false);

    if (!mismatchActiveRef.current && prevMismatchActive.current) {
      // Only reset when transitioning from wrong exercise state (true) to correct exercise state (false)
      handleReset();
    }

    prevMismatchActive.current = mismatchActiveRef.current;
  }, [mismatchActiveRef.current, handleReset]);