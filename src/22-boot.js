// Owns just the one piece of state App needs to share with the banner
// above it — everything else about tracking (the actual points, the
// screens involved) still lives inside App exactly as before.
function AppRoot() {
  const [personalTrackingOn, setPersonalTrackingOn] = useState(() => cacheGet('personalTrackingOn', false));
  return (
    <>
      <App personalTrackingOn={personalTrackingOn} setPersonalTrackingOn={setPersonalTrackingOn} />
      <TrackingBanner show={personalTrackingOn} />
    </>
  );
}

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null, info: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    this.setState({ info });
  }
  render() {
    if (this.state.error) {
      const msg =
        (this.state.error ? (this.state.error.message || String(this.state.error)) : 'Unknown error') +
        (this.state.error && this.state.error.stack ? '\n\n' + this.state.error.stack : '') +
        (this.state.info && this.state.info.componentStack ? '\n\nComponent stack:' + this.state.info.componentStack : '');
      return (
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem', fontFamily: 'sans-serif', color: '#ECE8DF', background: '#1B1E20', textAlign: 'center' }}>
          <div style={{ maxWidth: 520 }}>
            <h1 style={{ color: '#E8622C', fontSize: '1.4rem' }}>Something broke on this screen</h1>
            <p style={{ marginTop: '1rem' }}>Screenshot this and send it back — this has the exact detail needed to fix it:</p>
            <button onClick={() => window.location.reload()} style={{ marginTop: '1rem', padding: '0.75rem 1.5rem', fontSize: '1rem', fontWeight: 'bold', background: '#7FA37E', color: '#1B1F19', border: 'none', borderRadius: 8, cursor: 'pointer' }}>Try again</button>
            <pre style={{ textAlign: 'left', background: '#242829', padding: '1rem', borderRadius: 8, overflow: 'auto', fontSize: '0.7rem', whiteSpace: 'pre-wrap', marginTop: '1.5rem' }}>{msg}</pre>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<ErrorBoundary><AppRoot /></ErrorBoundary>);
