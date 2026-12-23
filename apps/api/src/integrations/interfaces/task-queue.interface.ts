export type TaskState = 'queued' | 'running' | 'completed' | 'failed';

export interface EnqueueTaskOptions {
  readonly userId?: string;
  readonly scheduledFor?: Date;
}

export interface TaskStatusRecord {
  readonly id: string;
  readonly taskType: string;
  readonly status: TaskState;
  readonly attempts: number;
  readonly errorMessage: string | null;
}

export interface ITaskQueue {
  readonly providerName: string;
  enqueue(
    taskType: string,
    payload: Record<string, unknown>,
    options?: EnqueueTaskOptions,
  ): Promise<string>;
  getStatus(taskId: string): Promise<TaskStatusRecord | null>;
}
