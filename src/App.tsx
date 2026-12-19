import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import Layout from './components/Layout';
import { Loading } from './components/ui';
import { buildDb, getJson, setDb } from './lib/data';
import type { Core } from './lib/types';
import Home from './pages/Home';

const Authorities = lazy(() => import('./pages/Authorities')), Authority = lazy(() => import('./pages/Authority')), Compare = lazy(() => import('./pages/Compare')), Explore = lazy(() => import('./pages/Explore')),
  Times = lazy(() => import('./pages/Times')), Refusals = lazy(() => import('./pages/Refusals')), Complaints = lazy(() => import('./pages/Complaints')), Court = lazy(() => import('./pages/Court')), Answers = lazy(() => import('./pages/Answers')), Before = lazy(() => import('./pages/Before')),
  Local = lazy(() => import('./pages/Local')), Index = lazy(() => import('./pages/Index')), Lab = lazy(() => import('./pages/Lab')), Research = lazy(() => import('./pages/Research')), Insights = lazy(() => import('./pages/Insights')), Deep = lazy(() => import('./pages/Deep')), Films = lazy(() => import('./pages/Films')), Measure = lazy(() => import('./pages/Measure')), Data = lazy(() => import('./pages/Data')), Method = lazy(() => import('./pages/Method')), About = lazy(() => import('./pages/About')), NotFound = lazy(() => import('./pages/NotFound'));
const Library = __OFFICE__ ? lazy(() => import('./pages/Library')) : null;

class Guard extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  render() { return this.state.bad ? <div className="wrap empty" role="alert"><h1>משהו השתבש במסך הזה</h1><p>אפשר לרענן את הדף, או לחזור לדף הבית.</p><p><a className="btn" href="./">לדף הבית</a></p></div> : this.props.children; }
}

export default function App() {
  const [state, set] = useState<'load' | 'ok' | 'bad'>('load'), loc = useLocation(), [n, again] = useState(0);
  useEffect(() => { set('load'); getJson<Core>('core').then((c) => { setDb(buildDb(c)); set('ok'); }, () => set('bad')); }, [n]);
  // a new screen starts at its top; a filter on the same screen keeps its place
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  return (
    <Layout ready={state === 'ok'}>
      {state !== 'ok' ? <Loading what="הנתונים" error={state === 'bad'} retry={() => again(n + 1)} /> : (
        <Guard key={loc.pathname}>
          <Suspense fallback={<Loading what="המסך" />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/authorities" element={<Authorities />} />
              <Route path="/authority/:id" element={<Authority />} />
              <Route path="/compare" element={<Compare />} />
              <Route path="/explore" element={<Explore />} />
              <Route path="/times" element={<Times />} />
              <Route path="/refusals" element={<Refusals />} />
              <Route path="/complaints" element={<Complaints />} />
              <Route path="/court" element={<Court />} />
              <Route path="/answers" element={<Answers />} />
              <Route path="/before" element={<Before />} />
              <Route path="/local" element={<Local />} />
              <Route path="/index" element={<Index />} />
              <Route path="/lab" element={<Lab />} />
              <Route path="/research" element={<Research />} />
              <Route path="/insights" element={<Insights />} />
              <Route path="/deep" element={<Deep />} />
              <Route path="/films" element={<Films />} />
              <Route path="/measure" element={<Measure />} />
              <Route path="/data" element={<Data />} />
              {Library && <Route path="/library" element={<Library />} />}
              <Route path="/method" element={<Method />} />
              <Route path="/about" element={<About />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </Guard>
      )}
    </Layout>
  );
}
