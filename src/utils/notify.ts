import { App } from 'antd';

type MessageInstance = ReturnType<typeof App.useApp>['message'];

let messageApi: MessageInstance | null = null;

export const setMessageInstance = (instance: MessageInstance) => {
  messageApi = instance;
};

type NotifyContent =
  | string
  | {
      content: string;
      key?: string;
      duration?: number;
    };

const resolveArgs = (input: NotifyContent) => {
  if (typeof input === 'string') {
    return { content: input };
  }
  return input;
};

const safeCall = (fn: (args: any) => any, input: NotifyContent) => {
  if (!messageApi) {
    console.warn('[notify] messageApi chưa được init');
    return;
  }
  const args = resolveArgs(input);
  return fn(args);
};

export const notify = {
  success: (input: NotifyContent) =>
    safeCall((args) => messageApi!.success(args), input),

  error: (input: NotifyContent) =>
    safeCall((args) => messageApi!.error(args), input),

  warning: (input: NotifyContent) =>
    safeCall((args) => messageApi!.warning(args), input),

  info: (input: NotifyContent) =>
    safeCall((args) => messageApi!.info(args), input),

  loading: (input: NotifyContent) =>
    safeCall(
      (args) =>
        messageApi!.loading({
          duration: 0,
          ...args
        }),
      input
    ),

  destroy: (key?: string) => {
    if (!messageApi) return;
    if (key) {
      messageApi.destroy(key);
    } else {
      messageApi.destroy();
    }
  }
};