import { useNavigate, Link } from 'react-router-dom';
import { BodyPicker, usePageTitle } from '../components/ui';

export default function NotFound({ what = 'הדף' }: { what?: string }) {
  usePageTitle('לא נמצא');
  const go = useNavigate();
  return (
    <div className="wrap page" style={{ maxWidth: 640, minHeight: 480 }}>
      <h1>{what} לא נמצא</h1>
      <p className="lede">ייתכן שהכתובת השתנתה. אפשר לחפש רשות לפי השם, או לחזור <Link to="/">לדף הבית</Link>.</p>
      <div style={{ marginTop: 20 }}><BodyPicker label="שם הרשות" onPick={(b) => go(`/authority/${b.id}`)} /></div>
    </div>
  );
}
