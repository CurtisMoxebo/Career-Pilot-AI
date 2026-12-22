import type { Prisma, PrismaClient } from '@prisma/client';
import type {
  EnqueueTaskOptions,
  ITaskQueue,
  TaskStatusRecord,
} from '../interfaces/index.js';

export class DatabaseTaskQueue implements ITaskQueue {
  readonly providerName = 'database';

  constructor(private readonly prisma: PrismaClient) {}

  async enqueue(
    taskType: string,
    payload: Record<string, unknown>,
    options: EnqueueTaskOptions = {},
  ): Promise<string> {
    const task = await this.prisma.backgroundTask.create({
      data: {
        taskType,
        payload: payload as Prisma.InputJsonValue,
        userId: options.userId,
        scheduledFor: options.scheduledFor ?? new Date(),
      },
      select: { id: true },
    });
    return task.id;
  }

  async getStatus(taskId: string): Promise<TaskStatusRecord | null> {
    const task = await this.prisma.backgroundTask.findUnique({
      where: { id: taskId },
      select: {
        id: true,
        taskType: true,
        status: true,
        attempts: true,
        errorMessage: true,
      },
    });
    return task;
  }
}
