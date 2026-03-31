import { App } from 'antd';

let messageApi: ReturnType<typeof App.useApp>['message'];

export const setMessageInstance = (instance: typeof messageApi) => {
  messageApi = instance;
};

export const notify = {
  success: (content: string) => messageApi?.success(content),
  error: (content: string) => messageApi?.error(content),
  warning: (content: string) => messageApi?.warning(content),
  info: (content: string) => messageApi?.info(content),
};