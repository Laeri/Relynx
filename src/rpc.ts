import {
  commands,
  Workspace,
  Collection,
  AddCollectionsResult,
  ImportCollectionResult,
  LoadRequestsResult,
  RunRequestCommand,
  RequestResult,
  RequestModel,
  RequestTreeNode,
  DragAndDropResult,
  Environment,
  ValidateGroupNameResult,
  LicenseData,
  CookieJar,
  RelynxError,
} from "./bindings";
import { catchError } from "./common/errorhandling";
import { CancellationToken } from "./model/error";

// tauri-specta wraps every command in a discriminated union; this helper
// flattens the success path and rethrows the typed error for the existing
// `.catch(catchError)` handlers in components to consume unchanged.
function unwrap<T>(p: Promise<{ status: "ok"; data: T } | { status: "error"; error: RelynxError }>): Promise<T> {
  return p.then((r) => {
    if (r.status === "ok") return r.data;
    throw r.error;
  });
}

class Backend {
  loadWorkspace(): Promise<Workspace> {
    return unwrap(commands.loadWorkspace());
  }

  removeCollection(collection: Collection): Promise<Workspace> {
    return unwrap(commands.removeCollection(collection));
  }

  selectDirectory(onSelect: (directoryPath: string) => void) {
    unwrap(commands.selectDirectory())
      .then((result) => {
        if (result) onSelect(result);
      })
      .catch(catchError);
  }

  selectFile(onSelect: (filepath: string) => void) {
    unwrap(commands.selectFile(null)).then((result) => {
      if (result) onSelect(result);
    });
  }

  is_directory_empty(path: string): Promise<boolean> {
    return unwrap(commands.isDirectoryEmpty(path));
  }

  updateWorkspace(workspace: Workspace): Promise<null> {
    return unwrap(commands.updateWorkspace(workspace)) as unknown as Promise<null>;
  }

  addExistingCollections(path: string, workspace: Workspace): Promise<AddCollectionsResult> {
    return unwrap(commands.addExistingCollections(path, workspace));
  }

  loadRequestsForCollection(collection: Collection): Promise<LoadRequestsResult> {
    return unwrap(commands.loadRequestsForCollection(collection));
  }

  loadEnvironments(collectionPath: string): Promise<Environment[]> {
    return unwrap(commands.loadEnvironments(collectionPath));
  }

  saveEnvironments(collection: Collection, environments: Environment[]): Promise<null> {
    return unwrap(
      commands.saveEnvironments({ collection_path: collection.path, environments })
    ) as unknown as Promise<null>;
  }

  importPostmanCollection(
    workspace: Workspace,
    import_postman_path: string,
    import_result_path: string
  ): Promise<ImportCollectionResult> {
    return unwrap(
      commands.importPostmanCollection(workspace, import_postman_path, import_result_path)
    );
  }

  importJetbrainsFolder(
    workspace: Workspace,
    import_jetbrains_folder: string,
    collection_name: string
  ): Promise<Workspace> {
    return unwrap(
      commands.importJetbrainsFolderCommand({ workspace, import_jetbrains_folder, collection_name })
    );
  }

  runRequest(runRequestCommand: RunRequestCommand, cancellationToken: CancellationToken): Promise<RequestResult> {
    return new Promise((resolve, reject) => {
      if (cancellationToken.cancelled) return;
      unwrap(commands.runRequest(runRequestCommand))
        .then((result) => {
          if (cancellationToken.cancelled) return;
          resolve(result);
        })
        .catch((cancel_val: unknown) => {
          if (cancellationToken.cancelled) return;
          reject(cancel_val);
        });
    });
  }

  getResponseFilepath(request_path: string, onSelected: (request_path: string) => void) {
    unwrap(commands.getResponseFilepath(request_path))
      .then((result) => {
        if (result) onSelected(result);
      })
      .catch(catchError);
  }

  validateResponseFilepath(filepath: string): Promise<boolean> {
    return unwrap(commands.validateResponseFilepath(filepath));
  }

  saveRequest(requests: RequestModel[], collection: Collection, oldName: string): Promise<string> {
    return unwrap(commands.saveRequest({ requests, collection, old_name: oldName }));
  }

  copyToClipboard(value: string): Promise<null> {
    return unwrap(commands.copyToClipboard(value)) as unknown as Promise<null>;
  }

  openFolderNative(path: string): Promise<null> {
    return unwrap(commands.openFolderNative(path)) as unknown as Promise<null>;
  }

  addRequestNode(
    collection: Collection,
    parent: RequestTreeNode,
    request_name: string,
    requestsInSameFile: RequestModel[]
  ): Promise<RequestTreeNode> {
    return unwrap(
      commands.addRequestNode({ collection, parent, request_name, requests_in_same_file: requestsInSameFile })
    );
  }

  addGroupNode(collection: Collection, parent: RequestTreeNode, groupName: string): Promise<RequestTreeNode> {
    return unwrap(commands.addGroupNode({ collection, parent, group_name: groupName }));
  }

  validateGroupName(old_path: string, new_name: string): Promise<ValidateGroupNameResult> {
    return unwrap(commands.validateGroupName({ old_path, new_name }));
  }

  renameGroup(collection_path: string, old_path: string, new_name: string): Promise<string> {
    return unwrap(commands.renameGroup({ collection_path, old_path, new_name }));
  }

  deleteNode(collection: Collection, node: RequestTreeNode, fileNode: RequestTreeNode | null): Promise<null> {
    return unwrap(
      commands.deleteNode({ collection, node, file_node: fileNode })
    ) as unknown as Promise<null>;
  }

  dragAndDrop(
    collection: Collection,
    dragNodeParent: RequestTreeNode,
    dragNode: RequestTreeNode,
    dropNode: RequestTreeNode,
    dropIndex: number
  ): Promise<DragAndDropResult> {
    return unwrap(
      commands.dragAndDrop({
        collection,
        drag_node_parent: dragNodeParent,
        drag_node: dragNode,
        drop_node: dropNode,
        drop_index: dropIndex,
      })
    );
  }

  reorderNodesWithinParent(
    collection: Collection,
    dragNode: RequestTreeNode,
    dropNode: RequestTreeNode,
    dropIndex: number
  ): Promise<RequestTreeNode> {
    return unwrap(
      commands.reorderNodesWithinParent({
        collection,
        drag_node: dragNode,
        drop_node: dropNode,
        drop_index: dropIndex,
      })
    );
  }

  hideGroup(path: string): Promise<null> {
    return unwrap(commands.hideGroup(path)) as unknown as Promise<null>;
  }

  chooseFileRelativeTo(base_path: string, onSelect: (path: string) => void) {
    unwrap(commands.chooseFileRelativeTo({ base_path }))
      .then((result) => {
        if (result) onSelect(result);
      })
      .catch(catchError);
  }

  loadLicenseData(): Promise<LicenseData> {
    return unwrap(commands.loadLicenseDataCommand());
  }

  saveLicenseData(licenseData: LicenseData): Promise<null> {
    return unwrap(commands.saveLicenseDataCommand(licenseData)) as unknown as Promise<null>;
  }

  isSignatureValid(licenseData: LicenseData): Promise<boolean> {
    return unwrap(commands.isSignatureValid(licenseData));
  }

  get_log_path(): Promise<string> {
    return unwrap(commands.getLogPathCommand());
  }

  copy_logfile_content_to_clipboard(): Promise<null> {
    return unwrap(commands.copyLogfileContentToClipboard()) as unknown as Promise<null>;
  }

  get_cookie_jar(collection: Collection): Promise<CookieJar> {
    return unwrap(commands.getCookieJarCommand({ collection }));
  }

  save_cookie_jar(collection: Collection, cookie_jar: CookieJar): Promise<null> {
    return unwrap(commands.saveCookieJarCommand({ collection, cookie_jar })) as unknown as Promise<null>;
  }
}

export const backend = new Backend();
