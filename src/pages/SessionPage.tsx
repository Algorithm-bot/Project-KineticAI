{/* Camera — Full width on mobile, 70% on desktop */}
          <div className="relative flex w-full lg:w-[70%] items-center justify-center bg-black lg:min-h-0">
            <video
              ref={videoRef}
              className={cn('h-full w-full object-cover', facingMode === 'user' && '-scale-x-100')}
              playsInline
              muted
            />
            <canvas
              ref={canvasRef}
              className={cn('pointer-events-none absolute inset-0 h-full w-full', facingMode === 'user' && '-scale-x-100')}
            />

            {/* FPS overlay */}
            <div className="absolute top-4 left-4 glass px-3 py-1.5 rounded-xl">
              <FPSCounter />
            </div>

            {/* Exercise indicator */}
            <div className="absolute top-4 right-4 glass px-3 py-1.5 rounded-xl text-caption font-medium">
              {exercise.name}
            </div>

            {/* Rep counter display */}
            <RepCounterDisplay />

            {/* Wrong exercise camera overlay */}
            <CameraOverlay />

            {/* Camera status overlays */}
            <AnimatePresence mode="wait">
              {cameraStatus === 'idle' && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit {{ opacity: 0 }}
                  className="absolute inset-0 flex flex-col items-center justify-center bg-black/60"
                >
                  <Camera className="mb-4 h-12 w-12 text-muted-foreground" />
                  <p className="mb-4 text-white text-body">Camera is not active</p>
                  <Button onClick={startCamera} className="btn-primary">
                    Start Camera
                  </Button>
                </motion.div>
              )

              {cameraStatus === 'requesting' && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="absolute inset-0 flex flex-col items-center justify-center bg-black/60"
                >
                  <div className="mb-4 h-8 w-8 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <p className="text-white text-body">Requesting camera access...</p>
                </motion.div>
              )

              {(cameraStatus === 'denied' || cameraStatus === 'error') && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 p-6"
                >
                  <CameraOff className="mb-4 h-12 w-12 text-error" />
                  <p className="mb-2 text-center text-heading-md">
                    {cameraStatus === 'denied' ? 'Camera access denied' : 'Camera error'}
                  </p>
                  <p className="mb-4 text-center text-body-sm text-muted-foreground">{cameraError}</p>
                  <Button onClick={startCamera} className="btn-primary">
                    Try Again
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>