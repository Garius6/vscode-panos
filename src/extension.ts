// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';
import { LanguageClient, LanguageClientOptions, ServerOptions, Executable } from 'vscode-languageclient/node';

let client: LanguageClient;

// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed
export async function activate(context: vscode.ExtensionContext) {

    const config = vscode.workspace.getConfiguration('panos');
    const customPath = config.get<string>('serverPath');

	const command = (customPath !== "" && customPath) ? customPath : getLspBinaryName();

    const run: Executable = {
        command: command,
        args: []
    };

    const serverOptions: ServerOptions = {
        run: run,
        debug: run
    };

    const clientOptions: LanguageClientOptions = {
        documentSelector: [{ scheme: 'file', language: 'panos' }],
        traceOutputChannel: vscode.window.createOutputChannel('Panos LSP Trace', { log: true })
    };

    client = new LanguageClient(
        'panos',
        'Panos Language Server',
        serverOptions,
        clientOptions
    );

    // Регистрируем команду перезапуска
    const restartCommand = vscode.commands.registerCommand('panos.restartServer', async () => {
        if (!client) {
            vscode.window.showErrorMessage("Клиент еще не запущен!");
            return;
        }
        
        vscode.window.showInformationMessage("Перезапуск Panos LSP...");
        try {
            // Метод restart() сам корректно убьет старый процесс Odin и запустит новый
            await client.restart();
            vscode.window.showInformationMessage("Panos LSP успешно перезапущен!");
        } catch (error) {
            vscode.window.showErrorMessage(`Ошибка перезапуска: ${error}`);
        }
    });

    // Добавляем команду в "подписки", чтобы она удалилась из памяти при отключении расширения
    context.subscriptions.push(restartCommand);

    // 3. Запускаем и ловим ошибки (например, если бинарник не найден)
    try {
        await client.start();
    } catch (error: any) {
        // Если команда не найдена, Node.js выкинет ошибку ENOENT
        if (error.code === 'ENOENT') {
            vscode.window.showErrorMessage(
                `Не удалось найти LSP сервер "${command}". Убедитесь, что он установлен и добавлен в PATH, или укажите путь в настройках.`,
                "Открыть настройки"
            ).then(selection => {
                if (selection === "Открыть настройки") {
                    vscode.commands.executeCommand('workbench.action.openSettings', 'panos.serverPath');
                }
            });
        } else {
            vscode.window.showErrorMessage(`Ошибка запуска LSP: ${error}`);
        }
    }
}

export function deactivate(): Thenable<void> | undefined {
    if (!client) {
        return undefined;
    }
    return client.stop();
}

function getLspBinaryName(): string {
    const platform = process.platform; // 'win32', 'linux', 'darwin'
    const arch = process.arch;         // 'x64', 'arm64', и т.д.

    // 1. Определяем ОС для вашего шаблона
    let osName = '';
    if (platform === 'linux') {
        osName = 'linux';
    } else if (platform === 'darwin') {
        osName = 'macos'; // Или 'macos', смотря как вы называете сборки для Mac
    } else if (platform === 'win32') {
        osName = 'windows';
    } else {
        throw new Error(`Операционная система ${platform} не поддерживается`);
    }

    // 2. Определяем архитектуру для вашего шаблона
    let archName = '';
    if (arch === 'x64') {
        archName = 'amd64';
    } else if (arch === 'arm64') {
        archName = 'arm64';
    } else {
        throw new Error(`Архитектура ${arch} не поддерживается`);
    }

    // 3. Собираем имя по вашему шаблону: panos-lsp-[os]-[arch]
    let binaryName = `panos-lsp-${osName}-${archName}`;

    console.error(`binary name = ${binaryName}`);

    // 4. Не забываем про расширение .exe для Windows!
    if (platform === 'win32') {
        binaryName += '.exe';
    }

    return binaryName;
}
