// Auto-start camera
  useEffect(() => {
    startCamera();
  }, [startCamera]);

  // Reset rep counters when wrong exercise state is cleared
  useEffect(() => {
    if (!mismatchActiveRef.current) {
      handleReset();
    }
  }, [mismatchActiveRef.current, handleReset]);