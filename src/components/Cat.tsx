import { cat } from './catMarker'
export const Cat = () => <span className="cat-picture" aria-hidden="true" dangerouslySetInnerHTML={{ __html: cat }} />
