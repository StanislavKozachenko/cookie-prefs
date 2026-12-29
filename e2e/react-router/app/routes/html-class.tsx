import { Link } from 'react-router';

// The root `Layout` renders it as `<html className>`, on this route only.
export const handle = { htmlClass: 'wide' };

export default function HtmlClass() {
  return (
    <main>
      <h1>Html class</h1>
      <Link data-testid="to-home" to="/">home</Link>
    </main>
  );
}
