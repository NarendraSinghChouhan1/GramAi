// Import React and charting libraries
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend);

const HISTORY_KEY = 'gramai_practice_history';

const loadHistory = () => {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
  } catch {
    return [];
  }
};

const formatDate = (iso) => {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

const Progress = () => {
  const history = loadHistory();

  const average = (arr) =>
    arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0;

  const overallAvg = average(history.map((h) => h.overall));
  const accuracyAvg = average(history.map((h) => h.accuracy));
  const fluencyAvg = average(history.map((h) => h.fluency));
  const best = history.length ? Math.max(...history.map((h) => h.overall)) : 0;

  const chartData = {
    labels: history.map((h) => formatDate(h.date)),
    datasets: [
      {
        label: 'Overall',
        data: history.map((h) => h.overall),
        borderColor: '#6d28d9',
        backgroundColor: 'rgba(109, 40, 217, 0.1)',
        fill: true,
        tension: 0.3,
        pointRadius: 4,
      },
      {
        label: 'Accuracy',
        data: history.map((h) => h.accuracy),
        borderColor: '#2563eb',
        backgroundColor: 'rgba(37, 99, 235, 0.1)',
        fill: true,
        tension: 0.3,
        pointRadius: 4,
      },
      {
        label: 'Fluency',
        data: history.map((h) => h.fluency),
        borderColor: '#16a34a',
        backgroundColor: 'rgba(22, 163, 74, 0.1)',
        fill: true,
        tension: 0.3,
        pointRadius: 4,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      y: {
        min: 0,
        max: 100,
        ticks: { callback: (v) => `${v}` },
      },
    },
    plugins: {
      legend: { position: 'bottom' },
    },
  };

  return (
    <div className="content">
      <div className="top-bar">
        <div className="heading">
          <h1>Your Progress</h1>
        </div>
      </div>

      {history.length === 0 ? (
        <div className="progress-empty">
          <i className="fas fa-chart-line" style={{ fontSize: '3rem', opacity: 0.3 }}></i>
          <h3>No practice sessions yet</h3>
          <p>
            Complete a pronunciation practice session in Interactive Tools and your scores
            will appear here.
          </p>
        </div>
      ) : (
        <>
          <div className="progress-stats">
            <div className="progress-stat-card">
              <span className="progress-stat-value">{history.length}</span>
              <span className="progress-stat-label">Practices</span>
            </div>
            <div className="progress-stat-card">
              <span className="progress-stat-value">{overallAvg}</span>
              <span className="progress-stat-label">Avg. Overall</span>
            </div>
            <div className="progress-stat-card">
              <span className="progress-stat-value">{accuracyAvg}</span>
              <span className="progress-stat-label">Avg. Accuracy</span>
            </div>
            <div className="progress-stat-card">
              <span className="progress-stat-value">{fluencyAvg}</span>
              <span className="progress-stat-label">Avg. Fluency</span>
            </div>
            <div className="progress-stat-card">
              <span className="progress-stat-value">{best}</span>
              <span className="progress-stat-label">Best Score</span>
            </div>
          </div>

          <div className="progress-chart-card">
            <h3>Score Over Time</h3>
            <div className="progress-chart-wrapper">
              <Line data={chartData} options={chartOptions} />
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Progress;
