/** An application sent from the contact page, by a visitor without an account. */
export interface Application {
  id: string;
  childName: string;
  birthYear: number;
  parentName: string;
  parentPhone: string;
  locationId: string;
  locationName: string;
  category: string;
  status: 'new' | 'contacted';
  createdAt: number;
}
