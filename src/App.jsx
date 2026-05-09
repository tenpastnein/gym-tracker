import { useState, useRef } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

// Set up LocalStorage to store values in browser
function useLocalStorage(key, initialValue) {
  const [storedValue, setStoredValue] = useState(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      console.error(error);
      return initialValue;
    }
  });

  const setValue = (value) => {
    try {
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      setStoredValue(valueToStore);
      window.localStorage.setItem(key, JSON.stringify(valueToStore));
    } catch (error) {
      console.error(error);
    }
  };

  return [storedValue, setValue];
}

// Main app - all in one page here, thank God for no additional components
export default function App() {
  const [workouts, setWorkouts] = useLocalStorage('gym-workouts-v2', []); // Work out how to delete v1 in Firefox!
  const fileInputRef = useRef(null); 
  
  // Create lists of exercises to determine units (reps x weight, reps, secs)
  const weightedExercises = [
    'Assisted Dip', 'Assisted Pull Up', 'Bicep Curls', 'Chest Press', 'Dumbell Rows', 
    'Hammer Curls', 'Hip Abduction', 'Hip Adduction', 'Lat Pulldown', 'Leg Curls', 
    'Leg Extension', 'Leg Press', 'Russian Twists', 'Seated Rows', 
    'Shoulder Press (Machine)', 'Shoulder Press (Dumbbell)', 'Smith Machine Squat'
  ];
  
  const bodyweightExercises = [
    'Chin Dips', 'Dead Bugs', 'Plank', 'Push Ups', 'Sit Ups'
  ];

  const allExercises = [...weightedExercises, ...bodyweightExercises].sort();

  // Create custom templates to make life easier
  const templates = {
    "Leg Day": [
      "Leg Press", "Leg Extension", "Leg Curls", "Hip Abduction", "Hip Adduction"
    ],
    "Arm Day": [
      "Chest Press", "Assisted Dip", "Assisted Pull Up", "Shoulder Press (Machine)", "Hammer Curls"
    ],
    "Home Circuits": [
      "Push Ups", "Chin Dips", "Dumbell Rows", "Shoulder Press (Dumbbell)", "Hammer Curls", "Plank", "Dead Bugs", "Russian Twists", "Sit Ups"
    ]
  };

  // Emojis cause stronk muscles
  const templateEmojis = {
    "Leg Day": "🦵",
    "Arm Day": "💪",
    "Home Circuits": "🏠"
  };

  // Form State
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [entries, setEntries] = useState([{ exercise: allExercises[0], reps: 0, weight: 0, unit: 'kg' }]);
  
  // UI State
  const [chartExercise, setChartExercise] = useState(allExercises[0]);
  const [chartUnit, setChartUnit] = useState('kg'); 
  const [isLoggerExpanded, setIsLoggerExpanded] = useState(true);

  // Entry handling - create new blank one, duplicate current one, update, remove, and template loading
  const addEntry = () => {
    const lastExercise = entries[entries.length - 1]?.exercise || allExercises[0];
    setEntries([...entries, { exercise: lastExercise, reps: 0, weight: 0, unit: 'kg' }]);
  };

  const duplicateEntry = (index) => {
    const entryToCopy = entries[index];
    const newEntries = [...entries];
    
    newEntries.splice(index + 1, 0, {
      exercise: entryToCopy.exercise,
      reps: 0,
      weight: 0,
      unit: entryToCopy.unit
    });
    
    setEntries(newEntries);
  };

  const updateEntry = (index, field, value) => {
    const newEntries = [...entries];
    newEntries[index][field] = value;
    setEntries(newEntries);
  };

  const removeEntry = (indexToRemove) => {
    setEntries(entries.filter((_, index) => index !== indexToRemove));
  };

  const loadTemplate = (templateName) => {
    const hasData = entries.some(e => e.reps > 0 || e.weight > 0);
    if (hasData && !window.confirm("Loading a template will clear your current unsaved entries. Continue?")) {
      return;
    }

    const templateExercises = templates[templateName];
    const newEntries = templateExercises.map(ex => ({
      exercise: ex,
      reps: 0,
      weight: 0,
      unit: 'kg'
    }));
    
    setEntries(newEntries);
    setIsLoggerExpanded(true); 
  };

  // Save workout to LocalStorage
  const saveWorkout = () => {
    const isValid = entries.every(e => {
      if (bodyweightExercises.includes(e.exercise)) return e.reps > 0;
      return e.reps > 0 && e.weight > 0;
    });

    if (!isValid) {
      alert("Please ensure all fields are filled out with values greater than 0!");
      return;
    }

    const newWorkout = {
      id: Date.now().toString(),
      date,
      entries: [...entries]
    };

    setWorkouts([...workouts, newWorkout]);
    setEntries([{ exercise: entries[entries.length-1].exercise, reps: 0, weight: 0, unit: 'kg' }]);
    
    setIsLoggerExpanded(false); 
  };

  // Graph time!
  const getChartData = (targetExercise) => {
    const isBodyweight = bodyweightExercises.includes(targetExercise);
    const metricByDate = {};

    workouts.forEach(workout => {
      workout.entries.forEach(entry => {
        if (entry.exercise === targetExercise) {
          let metricValue = 0;
          
          if (isBodyweight) {
            metricValue = Number(entry.reps);
          } else {
            const weightInKg = entry.unit === 'lbs' ? entry.weight / 2.20462 : Number(entry.weight);
            const displayWeight = chartUnit === 'kg' ? weightInKg : weightInKg * 2.20462;
            metricValue = Number(entry.reps) * displayWeight;
          }

          if (metricByDate[workout.date]) {
            metricByDate[workout.date] += metricValue;
          } else {
            metricByDate[workout.date] = metricValue;
          }
        }
      });
    });

    const chartData = Object.keys(metricByDate).map(dateKey => ({
      date: dateKey,
      metric: Number(metricByDate[dateKey].toFixed(2))
    }));

    return chartData.sort((a, b) => new Date(a.date) - new Date(b.date));
  };

  // Allow deletion, export and import of data in case I mess it up again
  const handleClearData = () => {
    if (window.confirm("⚠️ Are you sure you want to delete ALL your gym data? This cannot be undone!")) {
      setWorkouts([]);
    }
  };

  const handleExportData = () => {
    const dataStr = JSON.stringify(workouts, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gym-tracker-backup-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportData = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const importedData = JSON.parse(e.target.result);
        if (Array.isArray(importedData)) {
          setWorkouts(importedData);
          alert("Data imported successfully");
        } else {
          alert("Invalid JSON format");
        }
      } catch (err) {
        alert("Failed to parse the file - is it a valid JSON?");
      }
    };
    reader.readAsText(file);
    event.target.value = null; 
  };

  // Dark mode by design
  const theme = {
    bg: '#121212',
    surface: '#1e1e1e',
    text: '#ffffff',
    subText: '#aaaaaa',
    accent: '#bb86fc', 
    border: '#333333',
    inputBg: '#2c2c2c',
    danger: '#cf6679',
    success: '#03dac6',
    secondary: '#03dac6'
  };

  const isCurrentChartBodyweight = bodyweightExercises.includes(chartExercise);
  
  let chartMetricName = "Total Volume";
  if (isCurrentChartBodyweight) {
    chartMetricName = chartExercise === 'Plank' ? "Total Seconds" : "Total Reps";
  } else {
    chartMetricName = `Total Volume (${chartUnit})`;
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: theme.bg, color: theme.text, padding: '20px', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ maxWidth: '800px', margin: '0 auto', paddingBottom: '80px' }}>
        <h1 style={{ color: theme.accent, fontSize: '3rem' }}>🏋️‍♂️ Gym Tracker</h1>
        
        <div style={{ background: theme.surface, padding: '20px', borderRadius: '12px', marginBottom: '30px', border: `1px solid ${theme.border}` }}>
          
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '10px' }}>
            <h2 style={{ color: theme.text, margin: 0 }}>Log Your Session</h2>
            <div style={{ display: 'flex', gap: '8px' }}>
              <label style={{ color: theme.subText, alignSelf: 'center' }}>Date:</label>
              <input 
                type="date" 
                value={date} 
                onChange={e => setDate(e.target.value)} 
                style={{ background: theme.inputBg, color: theme.text, border: 'none', padding: '8px', borderRadius: '4px', colorScheme: 'dark' }}
              />
            </div>
          </div>

          {/* This div contains the templates and show/hide slide button */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderBottom: `1px solid ${theme.border}`, paddingBottom: '20px', marginBottom: isLoggerExpanded ? '25px' : '0', transition: 'margin 0.3s ease-in-out' }}>
            <div>
              <p style={{ color: theme.subText, marginBottom: '10px', fontSize: '0.9rem' }}>Quick Load Template:</p>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                {Object.keys(templates).map(templateName => (
                  <button
                    key={templateName}
                    onClick={() => loadTemplate(templateName)}
                    style={{ background: 'transparent', color: theme.secondary, border: `1px solid ${theme.secondary}`, padding: '6px 12px', borderRadius: '20px', cursor: 'pointer', fontSize: '0.9rem' }}
                  >
                    {/* Emojis. Emoji movie 2? */}
                    {templateEmojis[templateName] || '⚡'} {templateName}
                  </button>
                ))}
              </div>
            </div>
            
            <button 
              onClick={() => setIsLoggerExpanded(!isLoggerExpanded)}
              style={{ background: 'transparent', color: theme.subText, border: 'none', cursor: 'pointer', fontSize: '1rem', padding: '5px', display: 'flex', alignItems: 'center', gap: '6px' }}
              title={isLoggerExpanded ? "Hide entry form" : "Expand entry form"}
            >
              {isLoggerExpanded ? '▲ Hide' : '▼ Expand'}
            </button>
          </div>

          {/* Cha cha slide */}
          <div style={{ 
            display: 'grid', 
            gridTemplateRows: isLoggerExpanded ? '1fr' : '0fr',
            transition: 'grid-template-rows 0.3s ease-in-out'
          }}>
            <div style={{ overflow: 'hidden' }}>
              
              <div style={{ paddingTop: '5px' }}> 
                <div style={{ marginBottom: '15px' }}>
                  {entries.map((entry, index) => {
                    const isBodyweight = bodyweightExercises.includes(entry.exercise);
                    const isPlank = entry.exercise === 'Plank';
                    
                    return (
                      <div key={index} style={{ display: 'flex', gap: '8px', marginBottom: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
                        <span style={{ color: theme.subText, width: '20px' }}>{index + 1}.</span>
                        
                        <select 
                          value={entry.exercise} 
                          onChange={e => updateEntry(index, 'exercise', e.target.value)}
                          style={{ background: theme.inputBg, color: theme.text, border: 'none', padding: '8px', borderRadius: '4px', maxWidth: '180px' }}
                        >
                          {allExercises.map(ex => <option key={ex} value={ex}>{ex}</option>)}
                        </select>
                        
                        <input 
                          type="number" 
                          placeholder={isPlank ? "Secs" : "Reps"} 
                          value={entry.reps || ''} 
                          onChange={e => updateEntry(index, 'reps', e.target.value)} 
                          style={{ width: '80px', background: theme.inputBg, color: theme.text, border: 'none', padding: '8px', borderRadius: '4px' }}
                        />
                        
                        {!isBodyweight && (
                          <>
                            <span style={{ color: theme.subText }}>x</span>
                            <input 
                              type="number" 
                              placeholder="Weight" 
                              value={entry.weight || ''} 
                              onChange={e => updateEntry(index, 'weight', e.target.value)} 
                              style={{ width: '90px', background: theme.inputBg, color: theme.text, border: 'none', padding: '8px', borderRadius: '4px' }}
                            />
                            <select 
                              value={entry.unit} 
                              onChange={e => updateEntry(index, 'unit', e.target.value)}
                              style={{ background: theme.inputBg, color: theme.text, border: 'none', padding: '8px', borderRadius: '4px' }}
                            >
                              <option value="kg">kg</option>
                              <option value="lbs">lbs</option>
                            </select>
                          </>
                        )}

                        <div style={{ display: 'flex', gap: '8px', marginLeft: 'auto', alignItems: 'center' }}>
                          <button 
                            onClick={() => duplicateEntry(index)}
                            style={{ background: 'transparent', color: theme.success, border: 'none', cursor: 'pointer', fontSize: '1.6rem', fontWeight: 'bold', lineHeight: 1 }}
                            title="Add another set of this exercise"
                          >
                            +
                          </button>
                          {entries.length > 1 && (
                            <button 
                              onClick={() => removeEntry(index)}
                              style={{ background: 'transparent', color: theme.danger, border: 'none', cursor: 'pointer', fontSize: '1.6rem', fontWeight: 'bold', lineHeight: 1 }}
                              title="Remove set"
                            >
                              ×
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                  
                  <button 
                    onClick={addEntry} 
                    style={{ background: 'transparent', color: theme.accent, border: `1px dashed ${theme.accent}`, padding: '8px 16px', borderRadius: '4px', cursor: 'pointer', marginTop: '10px' }}
                  >
                    + Add New Exercise
                  </button>
                </div>

                <button 
                  onClick={saveWorkout}
                  style={{ width: '100%', background: theme.accent, color: theme.bg, padding: '12px', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '1.1rem', fontWeight: 'bold', marginTop: '20px' }}
                >
                  Save Session
                </button>
              </div>

            </div>
          </div>
        </div>

        {/* All important graph HTML */}
        <div style={{ background: theme.surface, border: `1px solid ${theme.border}`, padding: '20px', borderRadius: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '10px' }}>
            <h2 style={{ color: theme.text, margin: 0 }}>Progress Tracker</h2>
            
            <div style={{ display: 'flex', gap: '10px' }}>
              <select 
                value={chartExercise} 
                onChange={e => setChartExercise(e.target.value)}
                style={{ background: theme.inputBg, color: theme.text, border: 'none', padding: '8px', borderRadius: '4px', fontSize: '1rem' }}
              >
                {allExercises.map(ex => <option key={ex} value={ex}>{ex}</option>)}
              </select>

              {!isCurrentChartBodyweight && (
                <select 
                  value={chartUnit} 
                  onChange={e => setChartUnit(e.target.value)}
                  style={{ background: theme.inputBg, color: theme.text, border: 'none', padding: '8px', borderRadius: '4px', fontSize: '1rem' }}
                >
                  <option value="kg">kg</option>
                  <option value="lbs">lbs</option>
                </select>
              )}
            </div>
          </div>
          
          <p style={{ color: theme.subText, marginBottom: '20px' }}>
            {isCurrentChartBodyweight 
              ? `Showing total ${chartExercise === 'Plank' ? 'seconds' : 'reps'} per session.` 
              : `Showing total weight moved (reps × weight) per session in ${chartUnit}.`}
          </p>

          {workouts.length === 0 ? (
            <p style={{ color: theme.subText, textAlign: 'center', padding: '40px 0' }}>Log some workouts to see your graph!</p>
          ) : (
            <div style={{ width: '100%', height: 350 }}>
              <ResponsiveContainer>
                <LineChart data={getChartData(chartExercise)}>
                  <CartesianGrid strokeDasharray="3 3" stroke={theme.border} />
                  <XAxis dataKey="date" stroke={theme.subText} />
                  <YAxis stroke={theme.subText} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: theme.surface, borderColor: theme.border, color: theme.text }}
                    itemStyle={{ color: theme.accent }}
                  />
                  <Legend wrapperStyle={{ color: theme.text }} />
                  <Line 
                    type="monotone" 
                    dataKey="metric" 
                    stroke={theme.accent} 
                    strokeWidth={3} 
                    activeDot={{ r: 8 }} 
                    name={chartMetricName} 
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Import/export/delete buttons */}
      <div style={{ position: 'fixed', bottom: '20px', right: '20px', display: 'flex', gap: '10px' }}>
        
        <input 
          type="file" 
          accept=".json" 
          ref={fileInputRef} 
          onChange={handleImportData} 
          style={{ display: 'none' }} 
        />
        
        <button 
          onClick={() => fileInputRef.current.click()}
          style={{ background: theme.success, border: 'none', borderRadius: '50%', width: '50px', height: '50px', fontSize: '1.5rem', cursor: 'pointer', boxShadow: '0 4px 6px rgba(0,0,0,0.3)' }}
          title="Import Data"
        >
          ⬆️
        </button>

        <button 
          onClick={handleExportData}
          style={{ background: theme.accent, border: 'none', borderRadius: '50%', width: '50px', height: '50px', fontSize: '1.5rem', cursor: 'pointer', boxShadow: '0 4px 6px rgba(0,0,0,0.3)' }}
          title="Download Data"
        >
          ⬇️
        </button>

        <button 
          onClick={handleClearData}
          style={{ background: theme.danger, border: 'none', borderRadius: '50%', width: '50px', height: '50px', fontSize: '1.5rem', cursor: 'pointer', boxShadow: '0 4px 6px rgba(0,0,0,0.3)' }}
          title="Delete All Data"
        >
          🗑️
        </button>
      </div>

    </div>
  );
}