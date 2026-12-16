const path = require('path');
const webpack = require('webpack');
const HtmlWebpackPlugin = require('html-webpack-plugin');

function createConfig(isProd, standalone) {
  // Otherwise React is provided by the page, or bundled along with the demo
  const externalReact = isProd && !standalone;
  return {
    name: standalone ? 'standalone' : 'cardeditor',
    entry: isProd ? './src/lib/dom.js' : './src/index.js',
    output: {
      filename: standalone ? 'cardeditor.standalone.js' : 'cardeditor.js',
      chunkFilename: '[name].js',
      publicPath: 'auto',
      library: 'cardeditor',
      path: path.resolve(__dirname, 'dist'),
      // The standalone bundle is built along with the other one, do not remove each other
      clean: standalone ? false : {keep: /^cardeditor\.standalone\.js$/}
    },
    optimization: {
      minimize: false
    },
    plugins: [
	  new webpack.optimize.LimitChunkCountPlugin({
        maxChunks: 1,
      }),
      ...(standalone ? [] : [new HtmlWebpackPlugin({
        template: './public/index.html'
      })])
    ],
    // The library is shipped as a single, not minified bundle: only warn if it grows well beyond its usual size
    performance: {
      maxAssetSize: 12 * 1024 * 1024,
      maxEntrypointSize: 12 * 1024 * 1024
    },
    module: {
      rules: [
        {
          test: /\.m?js$/,
          include: path.resolve(__dirname, 'src'),
          use: {
            loader: 'babel-loader',
            options: {
              presets: [
                ['@babel/preset-env', { targets: {node: "current"} }],
                ["@babel/preset-react", { runtime: externalReact ? "classic" : "automatic", development: !isProd }]
              ]
            }
          }
        },
        {
          test: /\.css$/i,
          use: ["style-loader", "css-loader"],
        }
      ],
    },
    devServer: {
      static: {
        directory: path.join(__dirname, 'public')
      },
      port: 3000,
      hot: true,
      historyApiFallback: true
    },
    externals: externalReact ? {
      'react': 'React',
      'react-dom': 'ReactDOM',
      'react-dom/client': 'ReactDOM'
    } : {}
  };
}

module.exports = (env, argv) => {
  const isProd = argv.mode === 'production';
  // The standalone bundle includes React, for pages which are not React applications
  return isProd ? [createConfig(true, false), createConfig(true, true)] : createConfig(false, false);
};
