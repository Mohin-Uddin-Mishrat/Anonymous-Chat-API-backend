export interface AuthUser {
  id: string;
  username: string;
  createdAt: Date;
}

export interface SessionPayload {
  userId: string;
  username: string;
}
