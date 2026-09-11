import type { Employee, OrganizationConfig, Role } from '../domain/organization'
export function developEmployee(employee: Employee, practicedRole: Role, config: OrganizationConfig, exposure = 1): Employee {
  if (!config.growthEnabled || !(config.learningRate ?? 0.6) || !exposure) return employee
  const before = employee.abilities[practicedRole]
  const gain = (config.learningRate ?? 0.6) * (employee.learningFactor ?? 1) * exposure * (1 - before / 100)
  return { ...employee, abilities: { ...employee.abilities, [practicedRole]: Math.min(100, before + gain) } }
}
