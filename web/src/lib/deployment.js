import { useQuery } from '@tanstack/react-query';
import { getDeployment } from './api';

export function useDeployment() {
  return useQuery({ queryKey: ['deployment'], queryFn: getDeployment, staleTime: Infinity }).data;
}
