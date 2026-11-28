import { AuthUserRepository } from "../../../data/repositories/auth/auth-user-repository.ts";
import { JwtService, type AuthenticatedIdentity } from "./jwt-service.ts";

export type AuthenticationDependencies = {
  jwtService: { verify(token: string): Promise<AuthenticatedIdentity | null> };
  userRepository: { isActive(id: string): Promise<boolean> };
};

export async function verifyActiveIdentity(token: string | undefined, dependencies?: AuthenticationDependencies) {
  if (!token) return null;

  const jwtService = dependencies?.jwtService ?? new JwtService();
  const identity = await jwtService.verify(token);
  if (!identity) return null;

  const userRepository = dependencies?.userRepository ?? new AuthUserRepository();
  return (await userRepository.isActive(identity.userId)) ? identity : null;
}
