import { User } from "./users"

export interface AuthResult {
  success: boolean
  user?: User
  error?: string
}