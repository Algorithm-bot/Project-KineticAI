import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Check,
  Target,
  Dumbbell,
  Calendar,
  User,
  HeartPulse,
  Zap,
  Sparkles,
  Loader2,
} from 'lucide-react';
import { useAuth } from '@/context/AuthProvider';
import { useNavigate } from 'react-router-dom';
import {
  type FitnessGoal,
  type FitnessLevel,
  type Equipment,
  type Sex,
  type OnboardingFormData,
  EQUIPMENT_LABELS,
  EQUIPMENT_ICONS,
  DAYS_OPTIONS,
  SEX_OPTIONS,
  calculateActivityMultiplier,
} from '@/types/user';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils/cn';

const STEPS = [
  { id: 'goal', title: 'Your Goal', icon: Target },
  { id: 'level', title: 'Experience', icon: Dumbbell },
  { id: 'equipment', title: 'Equipment', icon: Sparkles },
  { id: 'schedule', title: 'Schedule', icon: Calendar },
  { id: 'body', title: 'Body Metrics', icon: User },
] as const;

type StepId = (typeof STEPS)[number]['id'];

const INITIAL_FORM_DATA: OnboardingFormData = {
  goal: 'general-fitness',
  level: 'beginner',
  daysPerWeek: 3,
  equipment: ['none'],
  heightCm: 170,
  weightKg: 70,
  age: 25,
  sex: 'male',
  injuries: '',
};

const GOAL_OPTIONS: { value: FitnessGoal; label: string; description: string; icon: typeof Target }[] = [
  { value: 'strength', label: 'Build Strength', description: 'Heavy compounds, low reps, longer rest', icon: Dumbbell },
  { value: 'hypertrophy', label: 'Build Muscle', description: 'Moderate weight, higher volume, controlled tempo', icon: Sparkles },
  { value: 'weight-loss', label: 'Lose Weight', description: 'Circuit style, higher reps, minimal rest', icon: HeartPulse },
  { value: 'endurance', label: 'Improve Endurance', description: 'High rep ranges, steady pace, shorter rest', icon: Zap },
  { value: 'mobility', label: 'Improve Mobility', description: 'Yoga/holds, full range of motion, daily practice', icon: Sparkles },
  { value: 'general-fitness', label: 'General Fitness', description: 'Balanced mix of strength, cardio, mobility', icon: Target },
];

const LEVEL_OPTIONS: { value: FitnessLevel; label: string; description: string }[] = [
  { value: 'beginner', label: 'Beginner (0-1 year)', description: 'New to training or returning after a break' },
  { value: 'intermediate', label: 'Intermediate (1-3 years)', description: 'Consistent training, know basic movements' },
  { value: 'advanced', label: 'Advanced (3+ years)', description: 'Experienced, comfortable with complex lifts' },
];

const stepVariants = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction > 0 ? 30 : -30,
  }),
  center: {
    opacity: 1,
    x: 0,
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction > 0 ? -30 : 30,
  }),
};

export function OnboardingPage() {
  const navigate = useNavigate();
  const { completeOnboarding, isLoading, error: authError, clearError } = useAuth();

  const [currentStep, setCurrentStep] = useState<StepId>('goal');
  const [formData, setFormData] = useState<OnboardingFormData>(INITIAL_FORM_DATA);
  const [bodyInputs, setBodyInputs] = useState({
    heightCm: String(INITIAL_FORM_DATA.heightCm),
    weightKg: String(INITIAL_FORM_DATA.weightKg),
    age: String(INITIAL_FORM_DATA.age),
  });
  const [stepDirection, setStepDirection] = useState(1);
  const [localError, setLocalError] = useState('');

  const currentStepIndex = STEPS.findIndex((s) => s.id === currentStep);
  const isFirstStep = currentStepIndex === 0;
  const isLastStep = currentStepIndex === STEPS.length - 1;

  const displayError = authError || localError;

  const handleNext = async () => {
    if (isLoading) return;
    setLocalError('');
    clearError();

    if (isLastStep) {
      const heightCm = Number(bodyInputs.heightCm);
      const weightKg = Number(bodyInputs.weightKg);
      const age = Number(bodyInputs.age);

      if (!bodyInputs.heightCm.trim() || !Number.isFinite(heightCm) || heightCm < 100 || heightCm > 250) {
        setLocalError('Please enter a valid height between 100 and 250 cm');
        return;
      }

      if (!bodyInputs.weightKg.trim() || !Number.isFinite(weightKg) || weightKg < 30 || weightKg > 200) {
        setLocalError('Please enter a valid weight between 30 and 200 kg');
        return;
      }

      if (!bodyInputs.age.trim() || !Number.isInteger(age) || age < 13 || age > 100) {
        setLocalError('Please enter a valid age between 13 and 100');
        return;
      }

      const equipment = formData.equipment.length > 0 ? formData.equipment : (['none'] as Equipment[]);
      const activityMultiplier = calculateActivityMultiplier(formData.level, formData.daysPerWeek);

      const fitnessProfile = {
        goal: formData.goal,
        level: formData.level,
        equipment,
        daysPerWeek: formData.daysPerWeek,
        heightCm,
        weightKg,
        age,
        sex: formData.sex,
        injuries: formData.injuries
          ? formData.injuries
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
        activityMultiplier,
      };

      setFormData((prev) => ({ ...prev, heightCm, weightKg, age, equipment }));

      try {
        await completeOnboarding(fitnessProfile);
        navigate('/');
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to complete onboarding';
        setLocalError(message);
      }
      return;
    }

    setStepDirection(1);
    setCurrentStep(STEPS[currentStepIndex + 1].id);
  };

  const handleBack = () => {
    if (isLoading || isFirstStep) return;
    setLocalError('');
    clearError();
    setStepDirection(-1);
    setCurrentStep(STEPS[currentStepIndex - 1].id);
  };

  const updateFormData = (data: Partial<OnboardingFormData>) => {
    setFormData((prev) => ({ ...prev, ...data }));
  };

  const handleEquipmentToggle = (equipment: Equipment) => {
    setFormData((prev) => {
      if (equipment === 'none') {
        return { ...prev, equipment: ['none'] };
      }

      const withoutNone = prev.equipment.filter((e) => e !== 'none');
      const has = withoutNone.includes(equipment);
      const updated = has
        ? withoutNone.filter((e) => e !== equipment)
        : [...withoutNone, equipment];

      return { ...prev, equipment: updated.length > 0 ? updated : ['none'] };
    });
  };

  const renderStep = () => {
    switch (currentStep) {
      case 'goal':
        return (
          <div className="space-y-4">
            <p className="text-muted-foreground text-center text-body-sm">
              This helps us personalize your workout plan and nutrition targets.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Select your fitness goal">
              {GOAL_OPTIONS.map(({ value, label, description, icon: Icon }) => {
                const isSelected = formData.goal === value;
                return (
                  <motion.button
                    key={value}
                    type="button"
                    onClick={() => updateFormData({ goal: value })}
                    className={cn(
                      'relative p-4 pr-10 rounded-xl border-2 transition-all text-left',
                      isSelected
                        ? 'border-primary bg-primary/5'
                        : 'border-border bg-muted/50 hover:border-primary/30'
                    )}
                    role="radio"
                    aria-checked={isSelected}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                  >
                    <div className="flex items-start gap-3">
                      <div className={cn('p-2 rounded-lg shrink-0', isSelected ? 'bg-primary/10' : 'bg-muted')}>
                        <Icon className={cn('h-5 w-5', isSelected ? 'text-primary' : 'text-muted-foreground')} aria-hidden="true" />
                      </div>
                      <div>
                        <p className="font-medium text-foreground">{label}</p>
                        <p className="text-caption text-muted-foreground">{description}</p>
                      </div>
                    </div>
                    {isSelected && (
                      <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                        <Check className="h-3 w-3 text-background" aria-hidden="true" />
                      </div>
                    )}
                  </motion.button>
                );
              })}
            </div>
          </div>
        );

      case 'level':
        return (
          <div className="space-y-4">
            <p className="text-muted-foreground text-center text-body-sm">
              We&apos;ll adjust exercise selection and volume based on your experience.
            </p>
            <div className="space-y-3" role="radiogroup" aria-label="Select your experience level">
              {LEVEL_OPTIONS.map(({ value, label, description }) => {
                const isSelected = formData.level === value;
                return (
                  <motion.button
                    key={value}
                    type="button"
                    onClick={() => updateFormData({ level: value })}
                    className={cn(
                      'w-full p-4 rounded-xl border-2 transition-all text-left',
                      isSelected
                        ? 'border-primary bg-primary/5'
                        : 'border-border bg-muted/50 hover:border-primary/30'
                    )}
                    role="radio"
                    aria-checked={isSelected}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-medium text-foreground">{label}</p>
                        <p className="text-caption text-muted-foreground">{description}</p>
                      </div>
                      {isSelected && (
                        <div className="w-5 h-5 shrink-0 rounded-full bg-primary flex items-center justify-center">
                          <Check className="h-3 w-3 text-background" aria-hidden="true" />
                        </div>
                      )}
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>
        );

      case 'equipment':
        return (
          <div className="space-y-4">
            <p className="text-muted-foreground text-center text-body-sm">
              Select all equipment you have access to. We&apos;ll only suggest exercises you can do.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="group" aria-label="Select your equipment">
              {Object.entries(EQUIPMENT_LABELS).map(([value, label]) => {
                const equip = value as Equipment;
                const isSelected = formData.equipment.includes(equip);
                return (
                  <motion.button
                    key={value}
                    type="button"
                    onClick={() => handleEquipmentToggle(equip)}
                    className={cn(
                      'relative p-4 pr-10 rounded-xl border-2 transition-all text-left',
                      isSelected
                        ? 'border-primary bg-primary/5'
                        : 'border-border bg-muted/50 hover:border-primary/30'
                    )}
                    role="checkbox"
                    aria-checked={isSelected}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-2xl" role="img" aria-hidden="true">
                        {EQUIPMENT_ICONS[equip]}
                      </span>
                      <span className="font-medium text-foreground">{label}</span>
                    </div>
                    {isSelected && (
                      <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                        <Check className="h-3 w-3 text-background" aria-hidden="true" />
                      </div>
                    )}
                  </motion.button>
                );
              })}
            </div>
          </div>
        );

      case 'schedule':
        return (
          <div className="space-y-4">
            <p className="text-muted-foreground text-center text-body-sm">
              How many days per week can you commit to training?
            </p>
            <div className="grid grid-cols-4 gap-3" role="radiogroup" aria-label="Select days per week">
              {DAYS_OPTIONS.map((days) => {
                const isSelected = formData.daysPerWeek === days;
                return (
                  <motion.button
                    key={days}
                    type="button"
                    onClick={() => updateFormData({ daysPerWeek: days })}
                    className={cn(
                      'relative aspect-square rounded-xl border-2 transition-all flex flex-col items-center justify-center',
                      isSelected
                        ? 'border-primary bg-primary/5'
                        : 'border-border bg-muted/50 hover:border-primary/30'
                    )}
                    role="radio"
                    aria-checked={isSelected}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                  >
                    <span className="font-display text-2xl font-bold text-foreground">{days}</span>
                    <span className="text-caption text-muted-foreground">day{days > 1 ? 's' : ''}/wk</span>
                    {isSelected && (
                      <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                        <Check className="h-3 w-3 text-background" aria-hidden="true" />
                      </div>
                    )}
                  </motion.button>
                );
              })}
            </div>
          </div>
        );

      case 'body':
        return (
          <div className="space-y-6">
            <p className="text-muted-foreground text-center text-body-sm">
              Used for calorie calculations and progress tracking, and saved to your account.
            </p>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="height" className="text-body-sm">
                  Height (cm)
                </Label>
                <Input
                  id="height"
                  type="number"
                  value={bodyInputs.heightCm}
                  onChange={(e) => setBodyInputs((prev) => ({ ...prev, heightCm: e.target.value }))}
                  min={100}
                  max={250}
                  step="any"
                  placeholder="170"
                />
              </div>

              <div>
                <Label htmlFor="weight" className="text-body-sm">
                  Weight (kg)
                </Label>
                <Input
                  id="weight"
                  type="number"
                  value={bodyInputs.weightKg}
                  onChange={(e) => setBodyInputs((prev) => ({ ...prev, weightKg: e.target.value }))}
                  min={30}
                  max={200}
                  step="0.1"
                  placeholder="70"
                />
              </div>

              <div>
                <Label htmlFor="age" className="text-body-sm">
                  Age
                </Label>
                <Input
                  id="age"
                  type="number"
                  value={bodyInputs.age}
                  onChange={(e) => setBodyInputs((prev) => ({ ...prev, age: e.target.value }))}
                  min={13}
                  max={100}
                  step={1}
                  placeholder="25"
                />
              </div>

              <div>
                <Label htmlFor="sex" className="text-body-sm">
                  Sex
                </Label>
                <select
                  id="sex"
                  value={formData.sex}
                  onChange={(e) => updateFormData({ sex: e.target.value as Sex })}
                  className="w-full px-3 py-3 rounded-xl border border-border bg-muted/50 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-transparent"
                >
                  {SEX_OPTIONS.map(({ value, label }) => (
                    <option key={value} value={value} className="bg-background text-foreground">
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <Label htmlFor="injuries" className="text-body-sm">
                Injuries / Limitations (comma separated)
              </Label>
              <textarea
                id="injuries"
                value={formData.injuries}
                onChange={(e) => updateFormData({ injuries: e.target.value })}
                rows={3}
                className="w-full px-3 py-3 rounded-xl border border-border bg-muted/50 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-transparent resize-none mt-1.5"
                placeholder="e.g., lower back pain, knee injury, shoulder impingement"
              />
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Progress Header */}
      <div className="border-b border-border px-4 py-4">
        <div className="mx-auto max-w-md">
          <div className="flex items-center justify-between mb-4">
            <div className="w-10 flex items-center justify-start">
              {!isFirstStep && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={handleBack}
                  disabled={isLoading}
                  aria-label="Previous step"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </Button>
              )}
            </div>

            <div className="flex-1 flex items-center justify-center">
              {STEPS.map((step, index) => {
                const isCompleted = index < currentStepIndex;
                const isCurrent = index === currentStepIndex;
                const StepIcon = step.icon;

                return (
                  <div
                    key={step.id}
                    className={`flex items-center ${index < STEPS.length - 1 ? 'flex-1' : ''}`}
                  >
                    <motion.div
                      aria-current={isCurrent ? 'step' : undefined}
                      title={step.title}
                      className={cn(
                        'w-8 h-8 shrink-0 rounded-full flex items-center justify-center transition-all',
                        isCurrent || isCompleted
                          ? 'bg-primary text-background'
                          : 'bg-muted text-muted-foreground'
                      )}
                      whileHover={{ scale: 1.1 }}
                    >
                      {isCompleted ? (
                        <Check className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <StepIcon className="h-4 w-4" aria-hidden="true" />
                      )}
                    </motion.div>
                    {index < STEPS.length - 1 && (
                      <motion.div
                        className={cn('h-0.5 flex-1 mx-1.5 transition-colors', isCompleted ? 'bg-primary' : 'bg-border')}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: isCompleted ? 1 : 0 }}
                        transition={{ duration: 0.3, ease: 'easeOut' }}
                        style={{ transformOrigin: 'left center' }}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="w-10" />
          </div>

          <div className="text-center">
            <h1 className="font-display text-xl font-bold text-foreground">
              {STEPS[currentStepIndex].title}
            </h1>
            <p className="text-caption text-muted-foreground mt-1">
              Step {currentStepIndex + 1} of {STEPS.length}
            </p>
          </div>
        </div>
      </div>

      {/* Step Content */}
      <main className="flex-1 flex items-start justify-center p-6 overflow-auto">
        <div className="w-full max-w-md">
          <Card>
            <CardContent className="pt-6">
              <AnimatePresence mode="wait" custom={stepDirection}>
                <motion.div
                  key={currentStep}
                  custom={stepDirection}
                  variants={stepVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  {renderStep()}
                </motion.div>
              </AnimatePresence>

              {/* Error Display */}
              {displayError && (
                <motion.div
                  role="alert"
                  aria-live="polite"
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-6 p-4 rounded-xl bg-error/10 border border-error/20 text-error text-body-sm"
                >
                  {displayError}
                </motion.div>
              )}

              {/* Navigation Buttons */}
              <div className="mt-8 flex items-center justify-between gap-4">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleBack}
                  disabled={isFirstStep || isLoading}
                  className="flex-1 flex items-center justify-center gap-1"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Back</span>
                </Button>

                <Button
                  type="button"
                  onClick={handleNext}
                  disabled={isLoading}
                  className="flex-1 flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>{isLastStep ? 'Saving...' : 'Loading...'}</span>
                    </>
                  ) : (
                    <>
                      <span>{isLastStep ? 'Complete Setup' : 'Next'}</span>
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}