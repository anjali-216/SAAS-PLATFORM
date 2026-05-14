/**
 * Deterministic host-port allocation.
 *
 * Each instance gets a fixed 20-slot block starting at 13000 + instanceId * 20.
 * gRPC ports use a separate 10-slot block starting at 50000 + instanceId * 10.
 *
 * Both formulas are collision-safe for up to 2,625 instances (HTTP) / 1,550 (gRPC)
 * before reaching the 65535 port ceiling — well above expected scale.
 */

export function allocateHostPort(instanceId: number, serviceIndex: number): number {
  return 13000 + instanceId * 20 + serviceIndex;
}

export function allocateGrpcHostPort(instanceId: number, serviceIndex: number): number {
  return 50000 + instanceId * 10 + serviceIndex;
}
